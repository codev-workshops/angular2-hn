import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import App from './App';
import FeedPage from './pages/FeedPage';
import ItemDetailsPage from './pages/ItemDetailsPage';
import UserPage from './pages/UserPage';

export const FEED_TYPES = ['news', 'newest', 'show', 'ask', 'jobs'] as const;
export type FeedType = (typeof FEED_TYPES)[number];

// Mirrors src/app/app.routes.ts of the Angular app.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Navigate to="news/1" replace /> },
      ...FEED_TYPES.map((feedType) => ({
        path: feedType,
        children: [{ path: ':page', element: <FeedPage feedType={feedType} /> }],
      })),
      { path: 'item', children: [{ path: ':id', element: <ItemDetailsPage /> }] },
      { path: 'user', children: [{ path: ':id', element: <UserPage /> }] },
    ],
  },
];

export const router = createBrowserRouter(routes);
