import { Link, Navigate } from 'react-router-dom';
import { useSpaces } from '../spaces/SpacesContext';
import { useSpots } from '../spots/useSpots';
import { useSpotFilters } from '../spots/useSpotFilters';
import { SpaceHeader } from '../components/SpaceHeader';
import { InstallBanner } from '../pwa/InstallBanner';
import { SpotListView } from '../components/SpotListView';

export function ListPage() {
  const { db, loading: spacesLoading, active } = useSpaces();
  const { spots, loading, error, unsynced } = useSpots(db, active?.id);
  const { search } = useSpotFilters();

  if (spacesLoading) return <main className="screen">Loading...</main>;
  // Not '/', which could redirect straight back to the list.
  if (!active) return <Navigate to="/map" replace />;

  const base = `/spaces/${active.id}`;

  return (
    <div className="list-screen">
      <SpaceHeader space={active} view="list" search={search} unsynced={unsynced} />
      <InstallBanner />
      <SpotListView
        spots={spots}
        loading={loading}
        error={error}
        base={base}
        emptyText="No spots yet. Tap Add spot to save your first one."
        actions={
          <Link className="button primary" to={`${base}/spots/new`}>
            + Add spot
          </Link>
        }
      />
    </div>
  );
}
