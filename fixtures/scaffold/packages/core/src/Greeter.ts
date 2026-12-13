import { Context, Effect, Layer, Schema } from "effect"

export class UnknownName extends Schema.TaggedError<UnknownName>()("UnknownName", {
  name: Schema.String
}) {}

export class Greeter extends Context.Service<
  Greeter,
  { readonly greet: (name: string) => Effect.Effect<string, UnknownName> }
>()("@fixture-scaffold/core/Greeter") {}

export const GreeterLive = Layer.succeed(Greeter, {
  greet: Effect.fn("Greeter.greet")(function* (name: string) {
    if (name.trim() === "") {
      return yield* new UnknownName({ name })
    }
    return `Hello, ${name}`
  })
})
