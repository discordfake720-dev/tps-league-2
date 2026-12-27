import { useEffect, useState } from 'react';

/** A player's picture, or a silhouette when none is uploaded. */
export default function Avatar({ player, size = 40 }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [player?.photo_url]);

  if (player?.photo_url && !broken) {
    return <img className="avatar" src={player.photo_url} alt="" width={size} height={size} onError={() => setBroken(true)} />;
  }
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill="#e4e4e4" />
      <circle cx="24" cy="19" r="9" fill="#8a8a8a" />
      <path d="M7 48c0-11 7-17 17-17s17 6 17 17z" fill="#8a8a8a" />
    </svg>
  );
}
