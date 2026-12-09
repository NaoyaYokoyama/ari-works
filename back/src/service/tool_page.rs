use rusqlite::{Connection, params};
use serde::Serialize;

// Tool の道具で残した Wiki・Note を探す（FN1001-BR05）。読み込み直すときに、道具の形のページだけを選べるように。
// 形は道具が書く見出し・表の列の名前で見る（本文にすべてあるもの）。読めるかどうかは画面で読むときに確かめる

// 道具ごとの、本文に必ずある文字
fn signature(tool: &str) -> Option<&'static [&'static str]> {
    match tool {
        "stakeholder" => Some(&["| 人・部署 |", "| 進め方 |"]),
        "risk" => Some(&["| リスク |", "| 起こりやすさ |", "| 影響 |"]),
        "logicTree" => Some(&["## 木"]),
        "issue" => Some(&["| 課題 |", "| 期限 |", "| 状態 |"]),
        "decision" => Some(&["| 評価軸 |", "| 重み |"]),
        _ => None,
    }
}

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ToolPage {
    // wiki か note
    pub kind: &'static str,
    pub id: String,
    pub title: String,
    pub updated_at: String,
}

// 本文に words をすべて含むか（instr で探す。% や _ を気にしなくてよい）。words は 3 つまで（足りない所は空の文字で、いつも当たる）
const WIKI_PAGES: &str = "SELECT wiki_id, title, updated_at FROM wiki
    WHERE instr(content, ?1) > 0 AND instr(content, ?2) > 0 AND instr(content, ?3) > 0";
const NOTE_PAGES: &str = "SELECT note_id, title, updated_at FROM note
    WHERE user_id = ?4 AND instr(content, ?1) > 0 AND instr(content, ?2) > 0 AND instr(content, ?3) > 0";

// Wiki は全員の、Note は本人のもの。新しく直した順。道具の名前が違えば None
pub fn find(
    conn: &Connection,
    user_id: &str,
    tool: &str,
) -> Option<rusqlite::Result<Vec<ToolPage>>> {
    let words = signature(tool)?;
    let word = |index: usize| words.get(index).copied().unwrap_or("");
    let run = || -> rusqlite::Result<Vec<ToolPage>> {
        let mut pages = Vec::new();
        for (kind, sql) in [("wiki", WIKI_PAGES), ("note", NOTE_PAGES)] {
            let mut stmt = conn.prepare(sql)?;
            // Wiki の SQL は ?4 を使わないので、渡す数を合わせる
            let rows = if kind == "wiki" {
                stmt.query_map(params![word(0), word(1), word(2)], |row| {
                    Ok(ToolPage {
                        kind,
                        id: row.get(0)?,
                        title: row.get(1)?,
                        updated_at: row.get(2)?,
                    })
                })?
                .collect::<rusqlite::Result<Vec<_>>>()?
            } else {
                stmt.query_map(params![word(0), word(1), word(2), user_id], |row| {
                    Ok(ToolPage {
                        kind,
                        id: row.get(0)?,
                        title: row.get(1)?,
                        updated_at: row.get(2)?,
                    })
                })?
                .collect::<rusqlite::Result<Vec<_>>>()?
            };
            pages.extend(rows);
        }
        pages.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
        Ok(pages)
    };
    Some(run())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::migration::migrate;

    #[test]
    fn finds_only_pages_in_the_tool_shape() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn);
        let tree = "## 木\n\n- 問い\n  - a\n";
        for (table, id, user, title, content) in [
            ("wiki", "w1", "u1", "木", tree),
            ("wiki", "w2", "u1", "ほか", "## 100% の木ではない"),
            ("note", "n1", "u1", "自分の木", tree),
            ("note", "n2", "u2", "ほかの人の木", tree),
        ] {
            let sql = if table == "wiki" {
                "INSERT INTO wiki (wiki_id, user_id, title, content) VALUES (?1, ?2, ?3, ?4)"
            } else {
                "INSERT INTO note (note_id, user_id, title, content) VALUES (?1, ?2, ?3, ?4)"
            };
            conn.execute(sql, params![id, user, title, content])
                .unwrap();
        }
        let mut ids: Vec<String> = find(&conn, "u1", "logicTree")
            .unwrap()
            .unwrap()
            .into_iter()
            .map(|page| page.id)
            .collect();
        ids.sort();
        assert_eq!(ids, ["n1", "w1"]);
        assert!(find(&conn, "u1", "risk").unwrap().unwrap().is_empty());
        assert!(find(&conn, "u1", "unknown").is_none());
    }
}
