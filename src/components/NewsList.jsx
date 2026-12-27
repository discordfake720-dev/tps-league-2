import { Link } from 'react-router-dom';
import { formatDate, NEWS_CATEGORIES } from '../lib/format';

export default function NewsList({ items, lead = false }) {
  return (
    <ul className={lead ? 'news-grid lead' : 'news-grid'}>
      {items.map((n) => (
        <li key={n.id}>
          <Link to={`/news/${n.id}`} className={n.image_url ? 'news-card has-image' : 'news-card'}>
            {n.image_url && <img className="news-image" src={n.image_url} alt="" loading="lazy" />}
            <h3>{n.title}</h3>
            <p>{n.excerpt}</p>
            <span className="meta">
              <span>{NEWS_CATEGORIES[n.category]}{n.video_url && <b className="has-video">Video</b>}</span>
              <time dateTime={n.published_at}>{formatDate(n.published_at)}</time>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
