import { useParams } from 'react-router-dom';

export default function UserPage() {
  const { id } = useParams();
  return <section data-testid="user-page">User placeholder: {id}</section>;
}
