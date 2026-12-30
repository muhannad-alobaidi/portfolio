// Demo build: the app's own client, answered in memory instead of over the network.
import { createTRPCReact } from '@trpc/react-query'
import { createTRPCProxyClient, TRPCClientError, type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import type { AppRouter } from '@/lib/backend/api-types'
import { callDemo } from '@/demo/server'

const demoLink: TRPCLink<AppRouter> = () => ({ op }) =>
  observable((observer) => {
    callDemo(op.path, op.type, op.input).then(
      (data) => {
        observer.next({ result: { type: 'data', data } } as never)
        observer.complete()
      },
      (error) => observer.error(TRPCClientError.from(error)),
    )
  })

export const trpc = createTRPCReact<AppRouter>()
export const trpcClient = trpc.createClient({ links: [demoLink] })
export const trpcVanillaClient = createTRPCProxyClient<AppRouter>({ links: [demoLink] })
