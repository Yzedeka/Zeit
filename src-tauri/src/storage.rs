use serde::de::DeserializeOwned;
use serde::Serialize;
use std::fs;
use std::path::Path;

/// Loads JSON from disk. A missing or unreadable file falls back to the
/// default value; a corrupt file is moved aside instead of blocking startup.
pub fn load_or_default<T: DeserializeOwned + Default>(path: &Path) -> T {
    let raw = match fs::read_to_string(path) {
        Ok(raw) => raw,
        Err(_) => return T::default(),
    };

    match serde_json::from_str::<T>(&raw) {
        Ok(value) => value,
        Err(error) => {
            eprintln!("Zeit: ignoring unreadable {}: {error}", path.display());
            let backup = path.with_extension("json.bak");
            let _ = fs::remove_file(&backup);
            let _ = fs::rename(path, &backup);
            T::default()
        }
    }
}

/// Writes JSON through a temporary file in the same directory so a crash
/// cannot leave a half-written settings or calendar file behind.
pub fn save_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(value)
        .map_err(|error| format!("Could not encode data: {error}"))?;
    let tmp = path.with_extension("json.tmp");

    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Could not create the data folder: {error}"))?;
    }

    fs::write(&tmp, bytes).map_err(|error| format!("Could not write data: {error}"))?;

    if let Err(first_error) = fs::rename(&tmp, path) {
        // Windows can refuse to replace an existing file in some environments.
        if fs::remove_file(path).is_ok() && fs::rename(&tmp, path).is_ok() {
            return Ok(());
        }
        let _ = fs::remove_file(&tmp);
        return Err(format!("Could not save data: {first_error}"));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    #[derive(Debug, Default, PartialEq, Serialize, Deserialize)]
    struct Sample {
        value: String,
        count: u32,
    }

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let dir =
            std::env::temp_dir().join(format!("zeit-storage-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn missing_file_returns_default() {
        let dir = temp_dir("missing");
        let loaded: Sample = load_or_default(&dir.join("none.json"));
        assert_eq!(loaded, Sample::default());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn round_trip_and_overwrite() {
        let dir = temp_dir("roundtrip");
        let path = dir.join("sample.json");
        let first = Sample {
            value: "one".into(),
            count: 1,
        };
        save_json(&path, &first).unwrap();
        let loaded: Sample = load_or_default(&path);
        assert_eq!(loaded, first);

        let second = Sample {
            value: "two".into(),
            count: 2,
        };
        save_json(&path, &second).unwrap();
        let loaded: Sample = load_or_default(&path);
        assert_eq!(loaded, second);
        assert!(!path.with_extension("json.tmp").exists());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn corrupt_file_is_moved_aside() {
        let dir = temp_dir("corrupt");
        let path = dir.join("sample.json");
        fs::write(&path, "{ not json").unwrap();
        let loaded: Sample = load_or_default(&path);
        assert_eq!(loaded, Sample::default());
        assert!(!path.exists());
        assert!(path.with_extension("json.bak").exists());
        let _ = fs::remove_dir_all(dir);
    }
}
