# Contributing

1. Branch from `main` and keep each change to one purpose.
2. Follow the conventions in the [development guide](docs/DEVELOPMENT_GUIDE.md).
3. Add tests for new behaviour, including who is _not_ allowed to do it.
4. Before opening a pull request, run:

   ```sh
   npm run format:check && npm run lint && npm run typecheck && npm test
   ```

5. If you changed a route or a shared schema, run `npm run openapi:export` and commit the result.
6. If you changed an entity, add a migration. Never edit a migration that has been released.

Do not commit secrets, real student data or examination papers. Test fixtures are synthetic and stay inside the test folders.
