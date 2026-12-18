// Rive files imported from assets/: Metro turns each into an asset id, which
// the Rive runtime takes as a branded number (RiveFileSource).
declare module '*.riv' {
  const asset: import('@rive-app/react-native').RiveFileSource;
  export default asset;
}
