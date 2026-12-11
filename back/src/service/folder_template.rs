use std::path::Path;

use rusqlite::Connection;

use crate::{repository::system_setting, service::node};

// Folder のテンプレートの置き場所（一番上のフォルダ。FN0301-BR43）
pub const ROOT: &str = "テンプレート";
// 前の版の置き場所の名前
const LEGACY_ROOT: &str = "ひな形";
// 名前を変え終わった印（system_setting）。一度だけ行い、あとで作った「ひな形」フォルダは変えない
const DONE_KEY: &str = "folder_template_renamed";

// 前の版の一番上の「ひな形」フォルダを「テンプレート」に名前を変える（2026-12-11 のユーザーの判断）。
// 「テンプレート」が既にあれば変えない。node テーブルのパスも変えるので、お気に入りなどはそのまま使える
pub fn rename_legacy_root(conn: &Connection, folder_root: &str) {
    match system_setting::find(conn, DONE_KEY) {
        Ok(None) => {}
        Ok(Some(_)) => return,
        Err(e) => {
            crate::elog!("folder template rename: {e}");
            return;
        }
    }
    let root = Path::new(folder_root);
    if root.join(LEGACY_ROOT).is_dir() && !root.join(ROOT).exists() {
        if let Err(e) = node::rename_node(conn, folder_root, "", LEGACY_ROOT, ROOT) {
            // ほかのアプリが開いているときなど。印を付けず、次の起動でもう一度試す
            crate::elog!("folder template rename: {e}");
            return;
        }
        println!("Folder の「{LEGACY_ROOT}」フォルダを「{ROOT}」に名前を変えました");
    }
    if let Err(e) = system_setting::upsert(conn, DONE_KEY, "1") {
        crate::elog!("folder template rename: {e}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::repository::node as node_repo;

    fn setup(name: &str) -> (Connection, std::path::PathBuf) {
        let conn = Connection::open_in_memory().unwrap();
        crate::database::migration::migrate(&conn);
        let root =
            std::env::temp_dir().join(format!("ari-folder-template-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(root.join("ひな形/案件")).unwrap();
        node_repo::create_node(&conn, "n1", "ひな形").unwrap();
        node_repo::create_node(&conn, "n2", "ひな形/案件").unwrap();
        (conn, root)
    }

    #[test]
    fn renames_legacy_root_once() {
        let (conn, root) = setup("once");
        let folder_root = root.to_str().unwrap();
        rename_legacy_root(&conn, folder_root);
        assert!(root.join("テンプレート/案件").is_dir());
        assert!(!root.join("ひな形").exists());
        // node の行も移り、node_id はそのまま
        let paths: Vec<(String, String)> = node_repo::find_all(&conn).unwrap();
        assert!(paths.contains(&("n2".to_string(), "テンプレート/案件".to_string())));

        // あとで作った「ひな形」は変えない
        std::fs::create_dir_all(root.join("ひな形")).unwrap();
        std::fs::remove_dir_all(root.join("テンプレート")).unwrap();
        rename_legacy_root(&conn, folder_root);
        assert!(root.join("ひな形").is_dir());
        std::fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn keeps_legacy_root_when_new_one_exists() {
        let (conn, root) = setup("exists");
        std::fs::create_dir_all(root.join("テンプレート")).unwrap();
        rename_legacy_root(&conn, root.to_str().unwrap());
        assert!(root.join("ひな形/案件").is_dir());
        std::fs::remove_dir_all(&root).unwrap();
    }
}
