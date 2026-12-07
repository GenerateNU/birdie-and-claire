/** The first stop for keyboard users: jumps past the header and navigation to the page's main
 * content. Hidden until it has focus. */
export function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(event) => {
        // Pages render their own <main>, so the link finds it rather than relying on an id.
        const main = document.querySelector("main");

        if (main === null) {
          return;
        }

        event.preventDefault();
        main.tabIndex = -1;
        main.focus();
      }}
      className="fixed left-md top-md z-50 -translate-y-[200%] bg-primary px-md py-sm text-label-m uppercase text-inverse focus-ring focus:translate-y-0 motion-safe:transition-transform"
    >
      Skip to main content
    </a>
  );
}
