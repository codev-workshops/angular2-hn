import { useParams } from 'react-router-dom';
import type { FeedType } from '../router';

export default function FeedPage({ feedType }: { feedType: FeedType }) {
  const { page } = useParams();
  return (
    <section data-testid="feed-page" data-feed-type={feedType}>
      Feed placeholder: {feedType} page {page}
    </section>
  );
}
