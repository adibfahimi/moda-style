import { A } from "@solidjs/router";
import Navbar from "./Navbar";

interface LoginGateProps {
  message: string;
}

/**
 * Standalone "login required" screen for protected routes.
 *
 * Pages render it through a reactive `<Show when={auth.isAuthenticated}>` rather
 * than an early return, because a hard refresh starts with the session still
 * loading; an early return would permanently show the gate to a signed-in user.
 */
export default function LoginGate(props: LoginGateProps) {
  return (
    <>
      <Navbar />
      <div class="flex min-h-screen items-center justify-center bg-base-200 px-4">
        <div class="card w-full max-w-md bg-base-100 shadow-xl">
          <div class="card-body items-center text-center">
            <h2 class="card-title">Login Required</h2>
            <p>{props.message}</p>
            <div class="card-actions mt-2">
              <A href="/login" class="btn btn-primary">
                Login
              </A>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
