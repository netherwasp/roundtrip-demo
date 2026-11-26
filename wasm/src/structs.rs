use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Auth {
    AuthLogin { payload: AuthLoginPayload },
    AuthRegister { payload: AuthRegisterPayload },
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct AuthLoginPayload {
    pub email: String,
    pub password: String, // HASHED BASE64 ENCODED PASSWORD
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct AuthRegisterPayload {
    pub full_name: String,
    pub email: String,
    pub contact: String,
    pub role: String,
    pub password: String, // HASHED BASE64 ENCODED PASSWORD
}
