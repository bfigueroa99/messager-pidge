import { Stack, useSegments } from 'expo-router';
import Head from 'expo-router/head';
import { Platform } from 'react-native';

import { pageLayout } from '../src/data/come-back';
import { useLoftTime } from '../src/data/loft-time';
import { routeTitle } from '../src/ui/route-title';

/**
 * `[M5-10]` The document's title, for whichever route has the focus. Here and
 * not in each route: a stack keeps the pages underneath mounted, and only one
 * of them may name the tab. `Stack.Screen`'s own `title` does not reach the
 * document — expo-router turns that off.
 */
function DocumentTitle() {
  const route = useSegments().join('/');
  return (
    <Head>
      <title>{routeTitle(route)}</title>
    </Head>
  );
}

export default function RootLayout() {
  useLoftTime();
  return (
    <>
      {/* On iOS `Head` feeds Handoff and Spotlight, which nothing here asks for. */}
      {Platform.OS === 'web' && <DocumentTitle />}
      <Stack screenOptions={{ headerShown: false }} screenLayout={pageLayout} />
    </>
  );
}
