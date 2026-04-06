// Controllers -- action orchestrators.
//
// Use controllers when an action coordinates multiple concerns:
//   - API call + UI feedback (notification/redirect)
//   - Multi-step flows (create resource, then navigate to it)
//   - Side effects beyond a single API call (clear cache, update local state)
//
// Use diplomat/serverClient for pure data-fetching (API call -> wire -> model).
//
// Example:
//   export { createItemAndNotify } from './items';
