// Lets TypeScript accept the global.css import in the root layout.
declare module '*.css';

// Drizzle migrations: .sql files are inlined as strings by babel-plugin-inline-import.
declare module '*.sql' {
  const sql: string;
  export default sql;
}
