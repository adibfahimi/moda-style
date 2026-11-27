import { createSignal, Show } from "solid-js";
import { A } from "@solidjs/router";
import Navbar from "../components/Navbar";
import { authService } from "../services/authService";

export default function ForgotPassword() {
  const [email, setEmail] = createSignal("");
  const [error, setError] = createSignal("");
  const [loading, setLoading] = createSignal(false);
  const [sent, setSent] = createSignal(false);
  const [demoToken, setDemoToken] = createSignal<string | null>(null);

  const handleSubmit = async (event: Event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await authService.resetPassword(email().trim());
      setDemoToken(result.reset_token ?? null);
      setSent(true);
    } catch (err: any) {
      setError(err.message || "Could not start the reset process");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div class="min-h-screen bg-base-200 flex flex-col">
      <Navbar />

      <div class="flex flex-1 items-center justify-center p-4 py-12">
        <div class="card w-full max-w-md bg-base-100 shadow-2xl">
          <div class="card-body gap-6">
            <div class="space-y-2 text-center">
              <h1 class="text-3xl font-black tracking-tight text-primary">
                Reset your password
              </h1>
              <p class="text-sm text-base-content/60">
                Enter the email address for your account and we will start the
                reset process.
              </p>
            </div>

            <Show
              when={!sent()}
              fallback={
                <div class="space-y-5">
                  <div class="alert alert-success">
                    <span>
                      If an account exists for {email()}, a reset link is on its
                      way.
                    </span>
                  </div>

                  <Show when={demoToken()}>
                    <div class="alert alert-info items-start">
                      <div class="space-y-3">
                        <p class="font-semibold">Demo mode</p>
                        <p class="text-sm">
                          Email delivery is disabled, so the reset token was
                          returned directly. Continue without waiting for a
                          message.
                        </p>
                        <A
                          href={`/reset-password?token=${encodeURIComponent(
                            demoToken()!,
                          )}`}
                          class="btn btn-primary btn-sm"
                        >
                          Choose a new password
                        </A>
                      </div>
                    </div>
                  </Show>

                  <Show when={!demoToken()}>
                    <p class="text-xs text-base-content/60">
                      This demo has no email provider. Set
                      <code class="mx-1 rounded bg-base-200 px-1">
                        AUTH_RESET_TOKEN_IN_RESPONSE=true
                      </code>
                      to get an in-page reset link.
                    </p>
                  </Show>

                  <A href="/login" class="btn btn-ghost btn-block">
                    Back to login
                  </A>
                </div>
              }
            >
              <Show when={error()}>
                <div class="alert alert-error">
                  <span>{error()}</span>
                </div>
              </Show>

              <form onSubmit={handleSubmit} class="space-y-4">
                <div class="form-control w-full">
                  <label class="label pb-1" for="reset-email">
                    <span class="label-text text-xs font-semibold uppercase tracking-wider opacity-70">
                      Email Address
                    </span>
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    placeholder="name@company.com"
                    class="input input-bordered w-full"
                    value={email()}
                    onInput={(event) => setEmail(event.currentTarget.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  class="btn btn-primary btn-block"
                  disabled={loading()}
                >
                  <Show
                    when={!loading()}
                    fallback={
                      <span class="loading loading-spinner loading-sm"></span>
                    }
                  >
                    Send reset link
                  </Show>
                </button>
              </form>

              <A href="/login" class="link link-hover text-center text-sm">
                Back to login
              </A>
            </Show>
          </div>
        </div>
      </div>
    </div>
  );
}
