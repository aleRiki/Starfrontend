import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { preferences } from './preferences';
import { webApi } from './web-api';

/** Uno por visita: uno solo para todo el servidor mezclaría datos entre personas. */
export const makeStore = () =>
  configureStore({
    reducer: {
      preferences: preferences.reducer,
      [webApi.reducerPath]: webApi.reducer,
    },
    middleware: (defaults) => defaults().concat(webApi.middleware),
  });

type Store = ReturnType<typeof makeStore>;
export type RootState = ReturnType<Store['getState']>;

export const useAppDispatch = useDispatch.withTypes<Store['dispatch']>();
export const useAppSelector = useSelector.withTypes<RootState>();
