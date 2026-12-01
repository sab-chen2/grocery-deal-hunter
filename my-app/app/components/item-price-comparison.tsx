import { compareOffers } from '@/src/compare-offers';
import { dollars } from '@/src/demo-store';

export default function ItemPriceComparison({ result, zip }: {
  result: ReturnType<typeof compareOffers>;
  zip: string;
}) {
  const { listings, bestOffers } = result;
  if (!bestOffers.length) return null;

  return <section className="item-comparison" aria-labelledby="item-comparison-title">
    <h2 id="item-comparison-title">Your items, store by store</h2>
    <p>Compare nearby stores for ZIP {zip}. Simulated prices are per package; differences include your chosen quantity. Discounts and availability are simulated, not retailer data.</p>
    {!listings.length ? <p role="status">No stores listed for this ZIP. Try 11201 for the demo.</p> : <div className="price-table-scroll" tabIndex={0} role="region" aria-label="Store price comparison, scroll horizontally to see all stores">
      <table className="price-table">
        <caption className="sr-only">Selected groceries and price differences across stores in {zip}</caption>
        <thead><tr><th scope="col">Grocery item</th>{listings.map(({ store }) => <th scope="col" key={store.id}>{store.name}<small>{store.address}</small></th>)}</tr></thead>
        <tbody>{bestOffers.map(({ item, best }) => <tr key={item.id}>
          <th scope="row">{item.name}<small>{item.size || 'Choose a product and size'} · Qty {item.quantity}</small></th>
          {listings.map(({ store, lines }) => {
            const line = lines.find(line => line.item.id === item.id);
            if (!line || !best) return <td key={store.id}>Unavailable</td>;
            const difference = line.cents - best.cents;
            return <td key={store.id} className={difference === 0 ? 'lowest-price' : undefined}>
              <strong>{dollars(line.cents / item.quantity / 100)} each</strong>
              <small>{dollars(line.cents / 100)} for {item.quantity}</small>
              <span>{difference === 0 ? 'Lowest price' : `${dollars(difference / 100)} more than lowest`}</span>
              {line.couponApplied && <small>Coupon required{line.offer.coupon?.code ? `: ${line.offer.coupon.code}` : ''}</small>}
            </td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>}
    <p className="fine-print">Real store locations with simulated database prices and availability. Unavailable means no eligible simulated offer, not confirmed out of stock. Estimates exclude tax and travel.</p>
  </section>;
}
