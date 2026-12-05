const images: Record<number, string> = {
  [-91000]: 'milk', [-91001]: 'eggs', [-91002]: 'bread', [-91003]: 'bananas', [-91004]: 'apples',
  [-91005]: 'chicken', [-91006]: 'rice', [-91007]: 'spaghetti', [-91008]: 'tomato-sauce',
  [-91009]: 'cheese', [-91010]: 'yogurt', [-91011]: 'broccoli', [-91012]: 'oats',
  [-91013]: 'peanut-butter', [-91014]: 'orange-juice',
};
export const PRODUCT_PLACEHOLDER = '/products/placeholder.webp';
export function productImagePath(productId?: number) {
  return productId !== undefined && images[productId] ? `/products/${images[productId]}.webp` : PRODUCT_PLACEHOLDER;
}
