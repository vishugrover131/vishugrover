function formatDistance(meters) {
  if (meters == null) return '';
  if (meters < 1000) return `${meters} m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}

export default function PersonCard({ person, onLike, onPass }) {
  return (
    <div className="person-card">
      <div className="person-photo">
        {person.photos?.[0] ? (
          <img src={person.photos[0]} alt={person.name} />
        ) : (
          <div className="photo-placeholder">{person.name?.[0] ?? '?'}</div>
        )}
        <span className="available-badge">Available now</span>
      </div>
      <div className="person-info">
        <h3>
          {person.name}
          {person.age ? `, ${person.age}` : ''}
        </h3>
        {person.city && <p className="muted">{person.city}</p>}
        <p className="distance">{formatDistance(person.distanceMeters)}</p>
        {person.bio && <p className="bio">{person.bio}</p>}
      </div>
      <div className="person-actions">
        <button className="btn-pass" onClick={() => onPass(person.id)}>
          Pass
        </button>
        <button className="btn-like" onClick={() => onLike(person.id)}>
          Like
        </button>
      </div>
    </div>
  );
}
