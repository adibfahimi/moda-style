import { createSignal, Show } from "solid-js";
import { A, useSearchParams } from "@solidjs/router";
import Navbar from "../components/Navbar";
import { authService } from "../services/authService";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [password, setPassword] = createSignal("");
  const [confirmation, setConfirmation] = createSignal("");
  const [error, setError] = createSignal("");
  const [loading, setLoading] = createSignal(false);
  const [done, setDone] = createSignal(false);

  const token = () => {
    const value = searchParams.token;
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };

  const handleSubmit = async (event: Event) => {
    event.preventDefault();
    setError("");

    if (password() !== confirmation()) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await authService.confirmPasswordReset(token(), password());
      setDone(true);
    } catch (err: any) {
      setError(err.message || "Could not reset the password");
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
                Choose a new password
              </h1>
              <p class="text-sm text-base-content/60">
                Use at least 6 characters. The link can only be used once.
              </p>
            </div>

            <Show when={token() === ""}>
              <div class="alert alert-warning items-start">
                <div class="space-y-3">
                  <p>This reset link is missing its token.</p>
                  <A href="/forgot-password" class="btn btn-sm">
                    Request a new link
                  </A>
                </div>
              </div>
            </Show>

            <Show when={done()}>
              <div class="space-y-4">
                <div class="alert alert-success">
                  <span>
                    Your password has been updated. You can sign in with it now.
                  </span>
                </div>
                <A href="/login" class="btn btn-primary btn-block">
                  Go to login
                </A>
              </div>
            </Show>

            <Show when={!done() && token() !== ""}>
              <Show when={error()}>
                <div class="alert alert-error">
                  <span>{error()}</span>
                </div>
              </Show>

              <form onSubmit={handleSubmit} class="space-y-4">
                <div class="form-control w-full">
                  <label class="label pb-1" for="new-password">
                    <span class="label-text text-xs font-semibold uppercase tracking-wider opacity-70">
                      New password
                    </span>
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    class="input input-bordered w-full"
                    value={password()}
                    onInput={(event) => setPassword(event.currentTarget.value)}
                    minlength={6}
                    autocomplete="new-password"
                    required
                  />
                </div>

                <div class="form-control w-full">
                  <label class="label pb-1" for="confirm-password">
                    <span class="label-text text-xs font-semibold uppercase tracking-wider opacity-70">
                      Confirm password
                    </span>
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    class="input input-bordered w-full"
                    value={confirmation()}
                    onInput={(event) =>
                      setConfirmation(event.currentTarget.value)
                    }
                    minlength={6}
                    autocomplete="new-password"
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
                    Update password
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
