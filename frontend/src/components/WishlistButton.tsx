import { createSignal, Show } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { useAuth } from "../context/AuthContext";
import { useWishlist } from "../context/WishlistContext";

interface WishlistButtonProps {
  productId: number;
  class?: string;
}

/**
 * Heart toggle for one product.
 *
 * It is a sibling of product links rather than a child, so clicking it never
 * triggers navigation. Guests are sent to the login page instead of seeing a
 * failed request; the wishlist context owns the request and surfaces any
 * backend error in a toast.
 */
export default function WishlistButton(props: WishlistButtonProps) {
  const auth = useAuth();
  const wishlist = useWishlist();
  const navigate = useNavigate();
  const [busy, setBusy] = createSignal(false);

  const wishlisted = () => wishlist.isWishlisted(props.productId);
  const label = () =>
    wishlisted() ? "Remove from wishlist" : "Add to wishlist";

  const handleClick = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    if (!auth.isAuthenticated) {
      navigate("/login");
      return;
    }

    setBusy(true);
    try {
      await wishlist.toggle(props.productId);
    } catch {
      // The context already surfaced the message in its toast.
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      class={`btn btn-circle btn-sm border border-base-300 bg-base-100/90 shadow-sm hover:bg-base-100 ${
        wishlisted() ? "text-error" : ""
      } ${props.class ?? ""}`}
      aria-label={label()}
      aria-pressed={wishlisted()}
      title={label()}
      onClick={handleClick}
      disabled={busy()}
    >
      <Show
        when={!busy()}
        fallback={<span class="loading loading-spinner loading-xs"></span>}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          fill={wishlisted() ? "currentColor" : "none"}
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
          />
        </svg>
      </Show>
    </button>
  );
}
