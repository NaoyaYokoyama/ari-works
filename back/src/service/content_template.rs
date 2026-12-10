use rusqlite::{Connection, OptionalExtension, params};

use crate::{
    common::id::{generate_content_folder_id, generate_note_id, generate_wiki_id},
    database::transaction::atomic,
    repository::{content_folder as folder_repo, system_setting},
    service::content_folder::Kind,
};

// Note・Wiki のテンプレート（FN0401-BR16）。一番上の「テンプレート」フォルダの Note・Wiki を、作るときに選べる。
// はじめから入れておくものは、最初の 1 回だけ本物の Note・Wiki としてそのフォルダに入れる（要らないものは自分で消せる）。
// Wiki は全員で 1 回、Note は人ごとに 1 回。消したものは入れ直さない。
// 後の版で足したものは別の組にし、前の版から使っている人にもその組だけ 1 回入れる（印は組ごと）
pub const FOLDER: &str = "テンプレート";

// タイトル（{{日付}} などは作るときに置き換える。無ければ名前で、作るときに自分で入れる）と本文
const NOTE_TEMPLATES: &[(&str, &str)] = &[
    (
        "日報 {{日付}}",
        include_str!("../data/content_template/daily.md"),
    ),
    (
        "議事録 {{日付}}",
        include_str!("../data/content_template/minutes.md"),
    ),
    (
        "週報 {{今週}}",
        include_str!("../data/content_template/weekly.md"),
    ),
    (
        "ふりかえり {{日付}}",
        include_str!("../data/content_template/retro.md"),
    ),
    (
        "1on1 {{日付}}",
        include_str!("../data/content_template/one_on_one.md"),
    ),
    (
        "調査メモ",
        include_str!("../data/content_template/investigation.md"),
    ),
];

const WIKI_TEMPLATES: &[(&str, &str)] = &[
    (
        "手順書",
        include_str!("../data/content_template/procedure.md"),
    ),
    (
        "議事録 {{日付}}",
        include_str!("../data/content_template/minutes.md"),
    ),
    (
        "障害 {{日付}}",
        include_str!("../data/content_template/incident.md"),
    ),
    (
        "設計メモ",
        include_str!("../data/content_template/design.md"),
    ),
    (
        "引き継ぎ {{日付}}",
        include_str!("../data/content_template/handover.md"),
    ),
];

// 後の版で足した Wiki のテンプレート（v0.6.0 の後。ARI Frame の記事から案内する。FN0401-BR16）
const WIKI_TEMPLATES_2: &[(&str, &str)] = &[
    (
        "プロジェクト憲章",
        include_str!("../data/content_template/charter.md"),
    ),
    (
        "課題管理表",
        include_str!("../data/content_template/issues.md"),
    ),
];

// Tool の「プロジェクトを始める」（FN1015）が写すページ。「テンプレート」の中の「プロジェクト」フォルダに入れる。
// 中身はだれでも直せる（足す・消す・書き換える）。道具の表の形のものは、その道具で読み込み直せる
pub const PROJECT_FOLDER: &str = "プロジェクト";

const PROJECT_TEMPLATES: &[(&str, &str)] = &[
    (
        "プロジェクト憲章",
        include_str!("../data/content_template/charter.md"),
    ),
    (
        "関わる人",
        include_str!("../data/content_template/project/stakeholders.md"),
    ),
    (
        "リスク管理表",
        include_str!("../data/content_template/project/risks.md"),
    ),
    (
        "課題管理表",
        include_str!("../data/content_template/issues.md"),
    ),
    (
        "ふりかえり",
        include_str!("../data/content_template/retro.md"),
    ),
];

type Templates = &'static [(&'static str, &'static str)];

// 組（印の後ろに付ける文字・「テンプレート」の中のフォルダ（空ならそのまま）・テンプレート）。はじめの組は印に何も付けない
fn sets(kind: Kind) -> &'static [(&'static str, &'static str, Templates)] {
    match kind {
        Kind::Note => &[("", "", NOTE_TEMPLATES)],
        Kind::Wiki => &[
            ("", "", WIKI_TEMPLATES),
            (":2", "", WIKI_TEMPLATES_2),
            (":3", PROJECT_FOLDER, PROJECT_TEMPLATES),
        ],
    }
}

const INSERT_NOTE: &str =
    "INSERT INTO note (note_id, user_id, title, content) VALUES (?1, ?2, ?3, ?4)";
const INSERT_WIKI: &str =
    "INSERT INTO wiki (wiki_id, user_id, title, content, updated_by) VALUES (?1, ?2, ?3, ?4, ?2)";

// 入れ終わった印（system_setting）。Note は人ごと
fn done_key(kind: Kind, user_id: &str) -> String {
    match kind {
        Kind::Note => format!("content_templates:note:{user_id}"),
        Kind::Wiki => "content_templates:wiki".to_string(),
    }
}

// ユーザーを消したときに、その人の印も消す
pub fn forget_user(conn: &Connection, user_id: &str) -> rusqlite::Result<usize> {
    let mut count = 0;
    for (suffix, _, _) in sets(Kind::Note) {
        count += conn.execute(
            "DELETE FROM system_setting WHERE key = ?1",
            [format!("{}{suffix}", done_key(Kind::Note, user_id))],
        )?;
    }
    Ok(count)
}

// まだなら、はじめのテンプレート（と後で足したもの）を「テンプレート」フォルダに入れる。同じタイトルがもうあれば入れない
pub fn ensure(conn: &Connection, kind: Kind, user_id: &str) -> rusqlite::Result<()> {
    for (suffix, sub_folder, templates) in sets(kind) {
        let key = format!("{}{suffix}", done_key(kind, user_id));
        ensure_set(conn, kind, user_id, &key, sub_folder, templates)?;
    }
    Ok(())
}

fn ensure_set(
    conn: &Connection,
    kind: Kind,
    user_id: &str,
    key: &str,
    sub_folder: &str,
    templates: &[(&str, &str)],
) -> rusqlite::Result<()> {
    if system_setting::find(conn, key)?.is_some() {
        return Ok(());
    }
    atomic(conn, |conn| {
        if system_setting::insert_if_missing(conn, key, "1")? == 0 {
            return Ok(());
        }
        let (name, owner) = match kind {
            Kind::Note => ("note", Some(user_id)),
            Kind::Wiki => ("wiki", None),
        };
        let mut folder_id = find_or_create(conn, name, owner, user_id, "", FOLDER)?;
        if !sub_folder.is_empty() {
            folder_id = find_or_create(conn, name, owner, user_id, &folder_id, sub_folder)?;
        }
        let existing = titles_in(conn, name, &folder_id)?;
        for (title, body) in templates {
            if existing.iter().any(|item| item.as_str() == *title) {
                continue;
            }
            // Windows で組み立てると git が改行を CRLF にして埋め込むことがあるため、LF にそろえる
            let body = body.replace("\r\n", "\n");
            let id = match kind {
                Kind::Note => {
                    let id = generate_note_id();
                    conn.execute(INSERT_NOTE, params![id, user_id, title, body])?;
                    id
                }
                Kind::Wiki => {
                    let id = generate_wiki_id();
                    conn.execute(INSERT_WIKI, params![id, user_id, title, body])?;
                    id
                }
            };
            folder_repo::place_item(conn, name, &id, &folder_id)?;
        }
        Ok(())
    })
}

// parent_id の中の name のフォルダ（無ければ作る）
fn find_or_create(
    conn: &Connection,
    kind: &str,
    owner: Option<&str>,
    user_id: &str,
    parent_id: &str,
    name: &str,
) -> rusqlite::Result<String> {
    let found = conn
        .query_row(
            "SELECT folder_id FROM content_folder WHERE kind = ?1 AND (?2 IS NULL OR user_id = ?2) AND parent_id = ?3 AND name = ?4",
            params![kind, owner, parent_id, name],
            |row| row.get(0),
        )
        .optional()?;
    if let Some(folder_id) = found {
        return Ok(folder_id);
    }
    let folder_id = generate_content_folder_id();
    folder_repo::create(conn, kind, user_id, &folder_id, parent_id, name)?;
    Ok(folder_id)
}

const NOTE_TITLES: &str = "SELECT n.title FROM note n JOIN content_folder_item i ON i.kind = 'note' AND i.item_id = n.note_id WHERE i.folder_id = ?1";
const WIKI_TITLES: &str = "SELECT w.title FROM wiki w JOIN content_folder_item i ON i.kind = 'wiki' AND i.item_id = w.wiki_id WHERE i.folder_id = ?1";

fn titles_in(conn: &Connection, kind: &str, folder_id: &str) -> rusqlite::Result<Vec<String>> {
    let sql = if kind == "note" {
        NOTE_TITLES
    } else {
        WIKI_TITLES
    };
    let mut stmt = conn.prepare(sql)?;
    stmt.query_map([folder_id], |row| row.get(0))?.collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn connect() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        for sql in [
            include_str!("../data/migration/T006_create_note.sql"),
            include_str!("../data/migration/T007_create_wiki.sql"),
            include_str!("../data/migration/T010_create_trash_backup.sql"),
            include_str!("../data/migration/T013_add_wiki_updated_by.sql"),
            include_str!("../data/migration/T016_create_content_folder.sql"),
        ] {
            conn.execute_batch(sql).unwrap();
        }
        conn
    }

    fn count(conn: &Connection, sql: &str) -> i64 {
        conn.query_row(sql, [], |row| row.get(0)).unwrap()
    }

    #[test]
    fn puts_templates_once() {
        let conn = connect();
        ensure(&conn, Kind::Wiki, "taro").unwrap();
        ensure(&conn, Kind::Wiki, "hanako").unwrap();
        assert_eq!(count(&conn, "SELECT COUNT(*) FROM wiki"), wiki_count());
        assert_eq!(
            count(
                &conn,
                "SELECT COUNT(*) FROM content_folder_item WHERE kind = 'wiki'"
            ),
            wiki_count()
        );

        // Note は人ごと
        ensure(&conn, Kind::Note, "taro").unwrap();
        ensure(&conn, Kind::Note, "hanako").unwrap();
        assert_eq!(
            count(&conn, "SELECT COUNT(*) FROM note WHERE user_id = 'hanako'"),
            NOTE_TEMPLATES.len() as i64
        );

        // 消したものは入れ直さない
        conn.execute_batch("DELETE FROM note WHERE user_id = 'taro'")
            .unwrap();
        ensure(&conn, Kind::Note, "taro").unwrap();
        assert_eq!(
            count(&conn, "SELECT COUNT(*) FROM note WHERE user_id = 'taro'"),
            0
        );
    }

    #[test]
    fn keeps_own_templates() {
        let conn = connect();
        // 前から自分で足していた「テンプレート」フォルダの「手順書」は残し、同じものを足さない
        folder_repo::create(&conn, "wiki", "taro", "F1", "", FOLDER).unwrap();
        conn.execute(INSERT_WIKI, params!["W1", "taro", "手順書", "自分の"])
            .unwrap();
        folder_repo::place_item(&conn, "wiki", "W1", "F1").unwrap();
        ensure(&conn, Kind::Wiki, "taro").unwrap();
        // 「テンプレート」と、その中の「プロジェクト」
        assert_eq!(count(&conn, "SELECT COUNT(*) FROM content_folder"), 2);
        assert_eq!(
            count(&conn, "SELECT COUNT(*) FROM wiki WHERE title = '手順書'"),
            1
        );
        assert_eq!(count(&conn, "SELECT COUNT(*) FROM wiki"), wiki_count());
    }

    #[test]
    fn adds_later_templates_to_old_users() {
        let conn = connect();
        // 前の版で、はじめの組だけ入れ終わっている
        conn.execute(
            "INSERT INTO system_setting (key, value) VALUES ('content_templates:wiki', '1')",
            [],
        )
        .unwrap();
        ensure(&conn, Kind::Wiki, "taro").unwrap();
        assert_eq!(
            count(&conn, "SELECT COUNT(*) FROM wiki"),
            (WIKI_TEMPLATES_2.len() + PROJECT_TEMPLATES.len()) as i64
        );
        // プロジェクトのページは「テンプレート」の中の「プロジェクト」フォルダに入る
        assert_eq!(
            count(
                &conn,
                "SELECT COUNT(*) FROM content_folder_item i JOIN content_folder f ON f.folder_id = i.folder_id
                 JOIN content_folder p ON p.folder_id = f.parent_id
                 WHERE f.name = 'プロジェクト' AND p.name = 'テンプレート'"
            ),
            PROJECT_TEMPLATES.len() as i64
        );
        // 2 回目は入れない
        conn.execute_batch("DELETE FROM wiki").unwrap();
        ensure(&conn, Kind::Wiki, "taro").unwrap();
        assert_eq!(count(&conn, "SELECT COUNT(*) FROM wiki"), 0);
    }

    fn wiki_count() -> i64 {
        sets(Kind::Wiki)
            .iter()
            .map(|(_, _, templates)| templates.len() as i64)
            .sum()
    }
}
