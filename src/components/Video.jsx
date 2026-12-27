import { useEffect, useState } from 'react';
import { youtubeId } from '../lib/video';

/** YouTube is only contacted once the visitor presses play. */
export default function Video({ url, title }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    setPlaying(false);
  }, [url]);
  const id = youtubeId(url);
  if (!id) return null;

  return (
    <div className="video">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)}>
          <span className="play" aria-hidden="true" />
          <strong>Watch the highlights</strong>
          <small>Plays from YouTube</small>
        </button>
      )}
    </div>
  );
}
