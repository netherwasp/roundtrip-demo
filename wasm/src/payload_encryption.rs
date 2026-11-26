use aes_gcm::{AeadInOut, Aes256Gcm, Key, KeyInit, Nonce, Tag, aead::inout::InOutBuf};
use rand::seq::SliceRandom;
use sha3::{Digest, Sha3_256};

use crate::EncryptionError::{self, DecryptPayloadError, EncryptPayloadError, InvalidPayload};

fn fold_u128(chunk: Vec<u8>) -> u128 {
    chunk.iter().fold(0u128, |acc, &b| (acc << 8) | (b as u128))
}

pub fn nlm_compute(x: u128, y: u128) -> u128 {
    // Mask for 48 bits
    const MASK48: u128 = (1 << 48) - 1; // 0xFFFFFFFFFFFF

    let mut r: u128 = 0;
    let mut y_val: u128 = y & MASK48; // constrain input y to 48 bits
    let f1_xor: u128 = (59032325644659 ^ 1) & MASK48; // constrain constant to 48 bits

    for _ in 0..47 {
        let r_rot_left = ((r << 1) | (r >> 47)) & MASK48;
        let y_rot_left = ((y_val << 1) | (y_val >> 47)) & MASK48;

        let r_rot_left_xor = r_rot_left ^ ((r_rot_left & 1) * f1_xor);
        let r_rot_left_xor_y = r_rot_left_xor ^ ((y_rot_left & 1) * (x & MASK48));

        y_val = y_rot_left;
        r = r_rot_left_xor_y & MASK48;
    }

    r & MASK48 // final output masked to 48 bits
}

pub fn decrypt_payload(payload: Vec<u8>, key: String) -> Result<String, EncryptionError> {
    // PAYLOAD LENGTH CHECK =======================================================
    if payload.len() < 58 {
        return Err(InvalidPayload(format!(
            "too short: {} bytes",
            payload.len()
        )));
    }

    // ENCRYPTED PARSING ==========================================================
    let aad_sequence = &payload[0..6];
    // [rand_1_vec, rand_2_vec, rand_3_vec, rand_4_vec, rand_5_vec, rand_6_vec]
    let rand_parsed: Vec<Vec<u8>> = payload[6..42]
        .chunks_exact(6)
        .map(|chunk| chunk.to_vec())
        .collect();

    // [rand_1, rand_2, rand_3, rand_4, rand_5, rand_6]
    let rands: Vec<u128> = rand_parsed
        .clone()
        .into_iter()
        .map(|rand_chunk| fold_u128(rand_chunk))
        .collect();

    // ADDITIONAL ASSIOCIATED DATA
    let aad: Vec<u8> = aad_sequence
        .iter()
        .map(|&seq| rand_parsed[seq as usize - 1].clone())
        .flatten()
        .collect();

    // NONCE
    let nlm1 = nlm_compute(rands[0], rands[1]);
    let nlm2 = nlm_compute(rands[2], rands[3]);
    let mut nonce = Vec::with_capacity(12);
    nonce.extend_from_slice(&nlm1.to_be_bytes()[10..]);
    nonce.extend_from_slice(&nlm2.to_be_bytes()[10..]);

    // TAG AND PAYLOAD
    let tag = &payload.as_slice()[42..58];
    let mut payload = payload[58..].to_vec();

    // PSEUDO KEY GENERATION ======================================================
    let nlm3 = &nlm_compute(rands[4], rands[5]).to_be_bytes()[10..];
    let key_hash = Sha3_256::digest(key.as_bytes()).to_vec();
    let nlm_hash = Sha3_256::digest(nlm3).to_vec();
    let ps_key: Vec<u8> = key_hash
        .iter()
        .zip(nlm_hash.iter())
        .map(|(&k_byte, &n_byte)| k_byte ^ n_byte)
        .collect();

    // DECRYPTING =================================================================
    let pseudo_key =
        Key::<Aes256Gcm>::try_from_iter(ps_key).map_err(|e| DecryptPayloadError(e.to_string()))?;
    let cipher_nonce =
        Nonce::try_from(nonce.as_slice()).map_err(|e| DecryptPayloadError(e.to_string()))?;
    let cipher_tag = Tag::try_from(tag).map_err(|e| DecryptPayloadError(e.to_string()))?;
    let cipher = Aes256Gcm::new(&pseudo_key);
    let _ = cipher
        .decrypt_inout_detached(
            &cipher_nonce,
            &aad,
            InOutBuf::from(payload.as_mut_slice()),
            &cipher_tag,
        )
        .map_err(|e| DecryptPayloadError(e.to_string()))?;

    let decrypted_payload =
        String::from_utf8(payload.clone()).map_err(|e| DecryptPayloadError(e.to_string()))?;

    println!("AAD SEQUENCE:         {aad_sequence:?}\n");
    println!("AAD:                  {aad:?}\n");
    println!("RANDOM:               {rand_parsed:?}\n");
    println!("TAG:                  {tag:?}\n");
    println!("DECRYPTED PAYLOAD:    {decrypted_payload:?}\n");

    Ok(decrypted_payload)
}

pub fn encrypt_payload(payload: String, key: String) -> Result<Vec<u8>, EncryptionError> {
    // MESSAGE RAND GENERATION ====================================================
    let rands: [[u8; 6]; 6] = std::array::from_fn(|_| rand::random());
    let mut placement = [1, 2, 3, 4, 5, 6];
    placement.shuffle(&mut rand::rng());

    let nlm1 = nlm_compute(fold_u128(rands[0].to_vec()), fold_u128(rands[1].to_vec()));
    let nlm2 = nlm_compute(fold_u128(rands[2].to_vec()), fold_u128(rands[3].to_vec()));
    let nlm3 = nlm_compute(fold_u128(rands[4].to_vec()), fold_u128(rands[5].to_vec()));

    // PSEUDO KEY GENERATION ======================================================
    let key_hash = Sha3_256::digest(key.as_bytes()).to_vec();
    let nlm_hash = Sha3_256::digest(&nlm3.to_be_bytes()[10..]).to_vec();
    let ps_key: Vec<u8> = key_hash
        .iter()
        .zip(nlm_hash.iter())
        .map(|(&k_byte, &n_byte)| k_byte ^ n_byte)
        .collect();

    let mut nonce = Vec::with_capacity(12);
    nonce.extend_from_slice(&nlm1.to_be_bytes()[10..]);
    nonce.extend_from_slice(&nlm2.to_be_bytes()[10..]);

    let aad: Vec<u8> = placement
        .iter()
        .flat_map(|&idx| rands[(idx - 1) as usize])
        .collect();

    let pseudo_key =
        Key::<Aes256Gcm>::try_from_iter(ps_key).map_err(|e| EncryptPayloadError(e.to_string()))?;
    let cipher_nonce =
        Nonce::try_from(nonce.as_slice()).map_err(|e| EncryptPayloadError(e.to_string()))?;
    let cipher = Aes256Gcm::new(&pseudo_key);
    let mut buf = payload.into_bytes();
    let tag = cipher
        .encrypt_inout_detached(&cipher_nonce, &aad, InOutBuf::from(buf.as_mut_slice()))
        .map_err(|e| EncryptPayloadError(e.to_string()))?;

    let mut encrypted_payload: Vec<u8> =
        Vec::with_capacity(placement.len() + rands.as_flattened().len() + tag.len() + buf.len());
    encrypted_payload.extend_from_slice(&placement);
    encrypted_payload.extend_from_slice(rands.as_flattened());
    encrypted_payload.extend_from_slice(&tag);
    encrypted_payload.extend_from_slice(&buf);

    println!("AAD SEQUENCE:         {placement:?}\n");
    println!("AAD:                  {aad:?}\n");
    println!("RANDOM:               {rands:?}\n");
    println!("TAG:                  {tag:?}\n");
    println!("ENCRYPTED PAYLOAD:    {encrypted_payload:?}\n");

    Ok(encrypted_payload)
}
