use axum::http::{HeaderMap, StatusCode};
use rusqlite::Connection;

use crate::api::error::ApiError;
use crate::config::app_state::AppState;
use crate::database::connection;
use crate::model::user::User;
use crate::service::auth;

// API の入り口で、ログインしている人を確かめる（していなければ 401）。DB の接続もいっしょに返す
pub fn login(state: &AppState, headers: &HeaderMap) -> Result<(Connection, User), ApiError> {
    let conn = connection::connect();
    let user = auth::get_login_user(&conn, state, headers).ok_or(StatusCode::UNAUTHORIZED)?;
    Ok((conn, user))
}

// 共有モードの管理者（登録した PC から使っている人。FN0102-BR12）だけ。ほかは 403 で message を返す
pub fn admin(
    state: &AppState,
    headers: &HeaderMap,
    message: &str,
) -> Result<(Connection, User), ApiError> {
    let (conn, user) = login(state, headers)?;
    if state.config.mode.is_local() || !auth::is_admin(&user) {
        return Err(ApiError::new(StatusCode::FORBIDDEN, message));
    }
    Ok((conn, user))
}

// 全員に効くものを扱える人（ローカルモードの人・共有モードの管理者。auth::can_manage）だけ。ほかは 403 で message を返す
pub fn manage(
    state: &AppState,
    headers: &HeaderMap,
    message: &str,
) -> Result<(Connection, User), ApiError> {
    let (conn, user) = login(state, headers)?;
    if !auth::can_manage(&state.config.mode, &user) {
        return Err(ApiError::new(StatusCode::FORBIDDEN, message));
    }
    Ok((conn, user))
}
