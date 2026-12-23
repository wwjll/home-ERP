import { createRootRoute, createRouter } from '@tanstack/react-router'
import { App } from './app/App'

const rootRoute = createRootRoute({
  component: App
})

export const router = createRouter({
  basepath: import.meta.env.BASE_URL,
  routeTree: rootRoute
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
