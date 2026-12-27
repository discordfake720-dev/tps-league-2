import { useEffect, useState } from 'react';

/** Choose or drop a picture and see it before saving. */
export default function ImagePicker({ label, hint, file, currentUrl, fallback, shape = 'square', onFile, onRemove }) {
  const [preview, setPreview] = useState(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const drop = (e) => {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
  };
  const shown = preview ?? currentUrl;

  return (
    <div
      className={`image-picker wide ${shape}${over ? ' over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <div className="image-preview">
        {shown ? <img src={shown} alt={`${label} preview`} /> : fallback}
      </div>
      <div>
        <label className="field">
          <span>{label}: choose a file or drop it here</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFile(e.target.files[0] ?? null)} />
        </label>
        <p>{hint}</p>
        {shown && <button type="button" className="button ghost small" onClick={onRemove}>Remove picture</button>}
      </div>
    </div>
  );
}
