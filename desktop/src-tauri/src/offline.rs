use serde::Deserialize;
use serde_json::Value;
use sqlx::{Pool, Sqlite};
use tauri_plugin_sql::{DbInstances, DbPool};

#[derive(Deserialize)]
pub struct WriteStatement {
    sql: String,
    params: Vec<Value>,
}

async fn execute_batch(pool: &Pool<Sqlite>, statements: Vec<WriteStatement>) -> Result<(), String> {
    let mut transaction = pool.begin().await.map_err(|error| error.to_string())?;
    for statement in statements {
        let mut query = sqlx::query(&statement.sql);
        for value in statement.params {
            query = match value {
                Value::Null => query.bind(None::<String>),
                Value::String(value) => query.bind(value),
                Value::Bool(value) => query.bind(value),
                Value::Number(value) if value.is_i64() => query.bind(value.as_i64()),
                Value::Number(value) => query.bind(value.as_f64()),
                _ => return Err("Parámetro SQLite no compatible.".into()),
            };
        }
        query
            .execute(&mut *transaction)
            .await
            .map_err(|error| error.to_string())?;
    }
    transaction
        .commit()
        .await
        .map_err(|error| error.to_string())
}

/// El plugin SQL usa un pool: BEGIN/COMMIT desde llamadas JS separadas no
/// garantizan la misma conexión. Este comando confirma el bloque y su avance
/// sobre una única transacción, incluso al cerrar la ventana durante la descarga.
#[tauri::command]
pub async fn offline_write_batch(
    statements: Vec<WriteStatement>,
    instances: tauri::State<'_, DbInstances>,
) -> Result<(), String> {
    let pools = instances.0.read().await;
    let Some(DbPool::Sqlite(pool)) = pools.get("sqlite:bibliaapp.db") else {
        return Err("La base de datos offline no está preparada.".into());
    };
    execute_batch(pool, statements).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn rows_and_checkpoint_commit_or_rollback_together() {
        tauri::async_runtime::block_on(async {
            let pool = sqlx::sqlite::SqlitePoolOptions::new()
                .max_connections(1)
                .connect("sqlite::memory:")
                .await
                .unwrap();
            sqlx::query("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)")
                .execute(&pool)
                .await
                .unwrap();
            let insert = |key: &str| WriteStatement {
                sql: "INSERT INTO meta (key, value) VALUES (?, ?)".into(),
                params: vec![json!(key), json!("guardado")],
            };
            assert!(execute_batch(&pool, vec![insert("page"), insert("page")])
                .await
                .is_err());
            let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM meta")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(count, 0);
            execute_batch(&pool, vec![insert("page"), insert("checkpoint")])
                .await
                .unwrap();
            let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM meta")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(count, 2);
        });
    }
}
