import { NavLink } from 'react-router-dom';
import { FEED_TYPES } from '../router';

export default function Header() {
  return (
    <header data-testid="app-header">
      <NavLink to="/news/1">Angular 2 HN</NavLink>
      <nav>
        {FEED_TYPES.filter((f) => f !== 'news').map((feedType) => (
          <NavLink key={feedType} to={`/${feedType}/1`}>
            {feedType}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
