import {
  createContext,
  useContext,
  type ParentComponent,
  createEffect,
  Show,
} from "solid-js";
import { createStore } from "solid-js/store";
import type { WishlistItem } from "../types";
import { cartService } from "../services/cartService";
import { useAuth } from "./AuthContext";

interface WishlistState {
  items: WishlistItem[];
  count: number;
  isLoading: boolean;
  error: string | null;
}

interface WishlistContextType extends WishlistState {
  isWishlisted: (productId: number) => boolean;
  toggle: (productId: number) => Promise<boolean>;
  refreshWishlist: () => Promise<void>;
  clearError: () => void;
}

const defaultWishlistContext: WishlistContextType = {
  items: [],
  count: 0,
  isLoading: false,
  error: null,
  isWishlisted: () => false,
  toggle: async () => false,
  refreshWishlist: async () => {},
  clearError: () => {},
};

const WishlistContext = createContext<WishlistContextType>(
  defaultWishlistContext,
);

export const WishlistProvider: ParentComponent = (props) => {
  const auth = useAuth();
  const [state, setState] = createStore<WishlistState>({
    items: [],
    count: 0,
    isLoading: false,
    error: null,
  });

  const refreshWishlist = async () => {
    if (!auth.isAuthenticated) {
      setState({ items: [], count: 0 });
      return;
    }

    setState({ isLoading: true });
    try {
      const wishlist = await cartService.getWishlist();
      setState({
        items: wishlist.items ?? [],
        count: wishlist.count,
        isLoading: false,
      });
    } catch (error) {
      console.error("Failed to fetch wishlist:", error);
      setState({ isLoading: false });
    }
  };

  // Keep the wishlist in sync with the session: load it on sign-in and clear it
  // on sign-out. Waiting for auth.isLoading avoids a request before the token
  // has been restored from storage.
  createEffect(() => {
    if (auth.isAuthenticated && !auth.isLoading) {
      refreshWishlist();
    } else if (!auth.isAuthenticated && !auth.isLoading) {
      setState({ items: [], count: 0 });
    }
  });

  const isWishlisted = (productId: number) =>
    (state.items ?? []).some((item) => item.product_id === productId);

  const toggle = async (productId: number) => {
    try {
      const { wishlisted } = await cartService.toggleWishlistItem(productId);
      await refreshWishlist();
      return wishlisted;
    } catch (error: any) {
      setState({ error: error?.message || "Failed to update wishlist" });
      throw error;
    }
  };

  const clearError = () => setState({ error: null });

  const value: WishlistContextType = {
    get items() {
      return state.items;
    },
    get count() {
      return state.count;
    },
    get isLoading() {
      return state.isLoading;
    },
    get error() {
      return state.error;
    },
    isWishlisted,
    toggle,
    refreshWishlist,
    clearError,
  };

  return (
    <WishlistContext.Provider value={value}>
      {props.children}
      <Show when={state.error}>
        <div class="toast toast-end toast-bottom z-50">
          <div class="alert alert-error shadow-lg">
            <span>{state.error}</span>
            <button
              type="button"
              class="btn btn-ghost btn-xs"
              onClick={clearError}
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        </div>
      </Show>
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  return useContext(WishlistContext);
};
