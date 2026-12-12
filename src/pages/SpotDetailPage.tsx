import { Link, useParams } from 'react-router-dom';
import { useSpaces } from '../spaces/SpacesContext';
import { useSpots } from '../spots/useSpots';
import { useAuth } from '../auth/AuthContext';
import { SpotDetailView } from '../components/SpotDetailView';

export function SpotDetailPage() {
  const { spaceId, spotId } = useParams();
  const { db } = useSpaces();
  const { state } = useAuth();
  const { spots, loading } = useSpots(db, spaceId);
  const spot = spots.find((s) => s.id === spotId);

  if (loading) return <main className="screen">Loading...</main>;
  if (!spot || !spaceId) {
    return (
      <main className="screen">
        <p>This spot was not found. It may have been deleted.</p>
        <Link to="/">Back</Link>
      </main>
    );
  }

  return (
    <SpotDetailView
      db={db}
      spaceId={spaceId}
      spot={spot}
      backTo="/"
      tagLink={(t) => `/list?tags=${encodeURIComponent(t)}`}
      edit={
        state.status === 'signedIn'
          ? { link: `/spaces/${spaceId}/spots/${spot.id}/edit`, uid: state.user.uid }
          : undefined
      }
    />
  );
}
