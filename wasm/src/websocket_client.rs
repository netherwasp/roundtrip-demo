use base64::{Engine as _, engine::general_purpose::STANDARD};
use futures_util::{SinkExt, StreamExt, stream::SplitSink};
use gloo_net::websocket::{Message, futures::WebSocket};
use js_sys::Function;
use serde::Serialize;
use serde_json::{Value, json};
use serde_wasm_bindgen::Serializer;
use sha3::{Digest, Sha3_256};
use std::{cell::RefCell, rc::Rc};
use wasm_bindgen::prelude::*;
use wasm_bindgen_futures::spawn_local;
use web_sys::console;

use crate::{
    Auth::{self, AuthLogin, AuthRegister},
    payload_encryption,
};

const CHUNKS_SIZE: usize = 256 * 1024;

#[wasm_bindgen]
pub struct WebSocketClient {
    writer: SplitSink<WebSocket, Message>,
    key: Rc<RefCell<Option<String>>>,
}

#[wasm_bindgen]
impl WebSocketClient {
    #[wasm_bindgen(constructor)]
    pub fn start(url: String, on_message: Function, on_close: Function) -> Self {
        console::log_1(&"WebSocket: connecting...".into());
        let web_socket = WebSocket::open(&url).expect("WebSocket Connection Error");
        let (writer, reader) = web_socket.split();
        let mut read = reader.fuse();
        let key = Rc::new(RefCell::new(None));
        let en_key = key.clone();
        spawn_local(async move {
            console::log_1(&"WebSocket: connected".into());
            while let Some(payload) = read.next().await {
                match payload {
                    Ok(Message::Text(text)) => match serde_json::from_str::<Value>(&text) {
                        Ok(value) => {
                            if let Some(k) = extract_ki(&value) {
                                *en_key.borrow_mut() = Some(k);
                                emit(&on_message, &json!({ "type" : "init" }));
                            }
                        }
                        Err(e) => console::error_1(&format!("Parse Text Error: {e}").into()),
                    },
                    Ok(Message::Bytes(bytes)) => {
                        let key = en_key.borrow().clone();
                        match key {
                            Some(key) => match parse_byte_message(&bytes, &key) {
                                Ok(js_val) => {
                                    let _ = on_message.call1(&JsValue::NULL, &js_val);
                                }
                                Err(e) => {
                                    console::error_1(&format!("Parse Bytes Error: {e}").into())
                                }
                            },
                            None => console::error_1(&"Bytes received before init (no ki)".into()),
                        }
                    }
                    Err(e) => console::error_1(&format!("WebSocket Error: {e:?}").into()),
                }
            }
            console::warn_1(&"WebSocket: connection closed".into());
            let _ = on_close.call0(&JsValue::NULL);
        });
        Self { writer, key }
    }

    pub async fn send(&mut self, _payload: String) {
        let payload = payload_modifier(_payload);
        let _ = self.writer.send(Message::Text(payload)).await;
    }

    pub async fn send_file(&mut self, payload: String, bytes: Vec<u8>) {
        let chunks = bytes.chunks(CHUNKS_SIZE);
        let header = serde_json::from_str::<Value>(&payload).unwrap_or_else(|_| json!({}));
        let total_chunks = chunks.len();

        for (seq, c) in chunks.enumerate() {
            let mut h = header.clone();

            if let Some(obj) = h.as_object_mut() {
                obj.extend(vec![
                    ("chunks".to_string(), json!(c)),
                    ("total_chunks".to_string(), json!(total_chunks)),
                    ("sequence".to_string(), json!(seq)),
                ])
            }
            self.send(h.to_string()).await
        }
    }

    pub async fn protected_send(&mut self, _payload: String) {
        let payload = payload_modifier(_payload);
        match payload_encryption::encrypt_payload(
            payload,
            self.key.borrow().clone().unwrap_or_default(),
        ) {
            Ok(encrypted) => {
                let _ = self.writer.send(Message::Bytes(encrypted)).await;
            }
            Err(e) => web_sys::console::error_1(&format!("encrypt failed: {e}").into()),
        }
    }

    pub async fn protected_send_file(&mut self, payload: String, bytes: Vec<u8>) {
        let chunks = bytes.chunks(CHUNKS_SIZE);
        let header = serde_json::from_str::<Value>(&payload).unwrap_or_else(|_| json!({}));
        let total_chunks = chunks.len();
        for (seq, c) in chunks.enumerate() {
            let mut h = header.clone();

            if let Some(obj) = h.as_object_mut() {
                obj.extend(vec![
                    ("chunks".to_string(), json!(c)),
                    ("total_chunks".to_string(), json!(total_chunks)),
                    ("sequence".to_string(), json!(seq)),
                ])
            }
            self.protected_send(h.to_string()).await
        }
    }

    pub async fn disconnect(&mut self) {
        let _ = self.writer.close().await;
    }
}

fn extract_ki(value: &Value) -> Option<String> {
    if value.get("type")?.as_str()? != "init" {
        return None;
    }
    let p = value.get("payload")?;
    p.as_str()
        .or_else(|| p.get("ki")?.as_str())
        .map(str::to_owned)
}

fn emit(on_message: &Function, value: &Value) {
    match value.serialize(&Serializer::json_compatible()) {
        Ok(js_val) => {
            let _ = on_message.call1(&JsValue::NULL, &js_val);
        }
        Err(e) => console::error_1(&format!("Serialize Error: {e}").into()),
    }
}

fn parse_byte_message(bytes: &[u8], key: &str) -> Result<JsValue, String> {
    let plain = payload_encryption::decrypt_payload(bytes.to_vec(), key.to_string())
        .map_err(|e| format!("decrypt failed: {e}"))?;
    let value: Value = serde_json::from_str(&plain).map_err(|e| e.to_string())?;
    value
        .serialize(&Serializer::json_compatible())
        .map_err(|e| e.to_string())
}

// fn parse_text_message(text: &str) -> Result<JsValue, serde_json::Error> {
//     let value: Value = serde_json::from_str(text)?;
//     Ok(value.serialize(&Serializer::json_compatible()).unwrap())
// }

fn hash(data: String) -> String {
    let result = Sha3_256::digest(data);
    STANDARD.encode(result)
}

fn payload_modifier(_payload: String) -> String {
    if let Ok(auth) = serde_json::from_str::<Auth>(&_payload) {
        match auth {
            AuthLogin { mut payload } => {
                let password_hash = hash(payload.password);
                payload.password = password_hash;
                json!({"type": "auth_login", "payload": payload}).to_string()
            }
            AuthRegister { mut payload } => {
                let password_hash = hash(payload.password);
                payload.password = password_hash;
                json!({"type": "auth_register", "payload": payload}).to_string()
            }
        }
    } else {
        _payload
    }
}
