declare module 'mapshaper' {
  interface Mapshaper {
    /** Runs mapshaper commands on in-memory files; resolves to the output files by name. */
    applyCommands(commands: string, input?: Record<string, string | Buffer>): Promise<Record<string, string | Buffer>>;
  }
  const mapshaper: Mapshaper;
  export default mapshaper;
}
