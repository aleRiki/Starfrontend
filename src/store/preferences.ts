import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type SalesView = 'mes' | 'semana';

/** Lo que cada persona elige en un panel y espera encontrar igual al volver. */
export const preferences = createSlice({
  name: 'preferences',
  initialState: { analysisPaused: false, salesView: 'mes' as SalesView },
  reducers: {
    analysisToggled(state) {
      state.analysisPaused = !state.analysisPaused;
    },
    salesViewChosen(state, action: PayloadAction<SalesView>) {
      state.salesView = action.payload;
    },
  },
});

export const { analysisToggled, salesViewChosen } = preferences.actions;
