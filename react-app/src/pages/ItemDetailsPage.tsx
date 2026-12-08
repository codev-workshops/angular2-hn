import { useParams } from 'react-router-dom';

export default function ItemDetailsPage() {
  const { id } = useParams();
  return <section data-testid="item-details-page">Item placeholder: {id}</section>;
}
