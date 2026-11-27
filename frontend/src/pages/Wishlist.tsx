import { For, Show, createSignal } from "solid-js";
import { A } from "@solidjs/router";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { useWishlist } from "../context/WishlistContext";

export default function Wishlist() {
  const auth = useAuth();
  const wishlist = useWishlist();
  const [removing, setRemoving] = createSignal<number | null>(null);

  const handleRemove = async (productId: number) => {
    setRemoving(productId);
    try {
      await wishlist.toggle(productId);
    } catch {
      // The wishlist context shows the failure in its toast.
    } finally {
      setRemoving(null);
    }
  };

  if (!auth.isAuthenticated) {
    return (
      <>
        <Navbar />
        <div class="min-h-screen bg-base-200 flex items-center justify-center px-4">
          <div class="card bg-base-100 shadow-xl w-full max-w-md">
            <div class="card-body items-center text-center">
              <h2 class="card-title">Login Required</h2>
              <p>Please login to view your wishlist</p>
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

  return (
    <>
      <Navbar />
      <div class="min-h-screen bg-base-100">
        <div class="container mx-auto max-w-7xl px-4 py-8">
          <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 class="text-3xl font-bold">My Wishlist</h1>
              <p class="mt-1 text-base-content/60">
                {wishlist.count} {wishlist.count === 1 ? "item" : "items"} saved
                for later
              </p>
            </div>
            <A href="/products" class="btn btn-ghost btn-sm">
              Continue shopping
            </A>
          </div>

          <Show
            when={!wishlist.isLoading}
            fallback={
              <div class="flex items-center justify-center py-20">
                <span class="loading loading-spinner loading-lg text-primary"></span>
              </div>
            }
          >
            <Show
              when={wishlist.items.length > 0}
              fallback={
                <div class="py-20 text-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="mx-auto h-28 w-28 text-base-300"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.5"
                      d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                    />
                  </svg>
                  <h2 class="mt-6 mb-2 text-2xl font-bold">
                    Your wishlist is empty
                  </h2>
                  <p class="mb-6 text-base-content/60">
                    Tap the heart on a product to save it here.
                  </p>
                  <A href="/products" class="btn btn-primary">
                    Browse products
                  </A>
                </div>
              }
            >
              <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <For each={wishlist.items}>
                  {(item) => (
                    <div class="card border border-base-200 bg-base-100 shadow-sm transition-shadow hover:shadow-xl">
                      <figure class="h-56 overflow-hidden bg-base-200">
                        <A
                          href={`/products/${item.product_id}`}
                          class="block h-full w-full"
                        >
                          <img
                            src={item.image_url || "/favicon.svg"}
                            alt={item.name}
                            class="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                          />
                        </A>
                      </figure>
                      <div class="card-body gap-3 p-5">
                        <div class="flex items-start justify-between gap-2">
                          <A
                            href={`/products/${item.product_id}`}
                            class="card-title text-lg leading-tight hover:text-primary"
                          >
                            {item.name}
                          </A>
                          <Show
                            when={item.in_stock}
                            fallback={
                              <div class="badge badge-error badge-sm whitespace-nowrap">
                                Out of Stock
                              </div>
                            }
                          >
                            <div class="badge badge-success badge-outline badge-sm whitespace-nowrap">
                              In Stock
                            </div>
                          </Show>
                        </div>

                        <span class="text-2xl font-bold text-base-content">
                          ${item.price.toFixed(2)}
                        </span>

                        <div class="card-actions mt-1 items-center justify-between">
                          <A
                            href={`/products/${item.product_id}`}
                            class="btn btn-primary btn-sm"
                          >
                            Choose options
                          </A>
                          <button
                            type="button"
                            class="btn btn-ghost btn-sm gap-2 text-error hover:bg-error/10"
                            onClick={() => handleRemove(item.product_id)}
                            disabled={removing() === item.product_id}
                          >
                            <Show
                              when={removing() !== item.product_id}
                              fallback={
                                <span class="loading loading-spinner loading-xs"></span>
                              }
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                class="h-4 w-4"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path
                                  stroke-linecap="round"
                                  stroke-linejoin="round"
                                  stroke-width="2"
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                              Remove
                            </Show>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </div>
      </div>
    </>
  );
}
