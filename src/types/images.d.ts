// Images imported from assets/: Metro turns each into an asset id, with its
// @2x and @3x versions (expo-env.d.ts declares them too, but is not committed).
declare module '*.png' {
  const asset: number;
  export default asset;
}
