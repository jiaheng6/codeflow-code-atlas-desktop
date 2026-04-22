import {
  DEFAULT_VIEW_BY_DIMENSION,
  DIMENSION_META,
  getViewsForDimension
} from './graph/sharedGraphUtils.js';

export default function GraphModeTabs({
  activeDimension,
  activeView,
  onChangeDimension,
  onChangeView
}) {
  const views = getViewsForDimension(activeDimension);

  return (
    <div className="graph-mode-tabs">
      <div className="graph-dimension-tabs">
        {Object.entries(DIMENSION_META).map(([dimension, meta]) => (
          <button
            key={dimension}
            className={activeDimension === dimension ? 'active' : ''}
            onClick={() => {
              onChangeDimension(dimension);
              onChangeView(DEFAULT_VIEW_BY_DIMENSION[dimension]);
            }}
          >
            {meta.label}
          </button>
        ))}
      </div>

      <div className="graph-view-tabs">
        {views.map((view) => (
          <button
            key={view.key}
            className={activeView === view.key ? 'active' : ''}
            onClick={() => onChangeView(view.key)}
          >
            {view.shortLabel}
          </button>
        ))}
      </div>
    </div>
  );
}
