import { CartProvider } from './Cart/CartProvider';
import { useCartContext } from './Cart/context';

// TalkJsProvider is imported from its own file where needed. Keeping it out of
// this barrel stops the chat library loading on every page via the cart button.
export { CartProvider, useCartContext };
