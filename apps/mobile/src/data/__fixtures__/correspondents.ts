import type { CorrespondentRow, CorrespondentsAnswer } from '../correspondents';

export const LOS_ANGELES = { home_lat: 34.0522, home_lon: -118.2437 };

export const ANA_IN_NEW_YORK: CorrespondentRow = {
  conversation_id: 'conv-ana',
  user_id: 'user-ana',
  display_name: 'Ana',
  city_label: 'New York, NY',
  home_lat: 40.7128,
  home_lon: -74.006,
};

export const ELI_WITH_NO_LOFT: CorrespondentRow = {
  conversation_id: 'conv-eli',
  user_id: 'user-eli',
  display_name: 'Eli',
  city_label: null,
  home_lat: null,
  home_lon: null,
};

/** Written to from Los Angeles. */
export const ANA_AND_ELI: CorrespondentsAnswer = { own: LOS_ANGELES, rows: [ANA_IN_NEW_YORK, ELI_WITH_NO_LOFT] };
