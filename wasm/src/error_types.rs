use thiserror::{self};

#[derive(thiserror::Error, Debug)]
pub enum EncryptionError {
    #[error("Failed to encrypt payload: {0}")]
    EncryptPayloadError(String),
    #[error("Failed to decrypt payload: {0}")]
    DecryptPayloadError(String),
    #[error("Invalid payload: {0}")]
    InvalidPayload(String),
}
