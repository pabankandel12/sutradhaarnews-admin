import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { Shell } from "./shell";
type Item = { title: string; meta: string; state?: string };
export function ResourcePage({
  title,
  description,
  button,
  items,
}: {
  title: string;
  description: string;
  button: string;
  items: Item[];
}) {
  return (
    <Shell
      title={title}
      action={
        <button className="primary-btn">
          <FontAwesomeIcon icon={faPlus} /> {button}
        </button>
      }
    >
      <section className="panel resource">
        <div className="panel-head">
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <div className="mini-search">
            <input placeholder="खोज्नुहोस्..." />
          </div>
        </div>
        <div className="resource-list">
          {items.map((x, i) => (
            <article key={x.title}>
              <div className="resource-icon">
                {String(i + 1).padStart(2, "0")}
              </div>
              <div>
                <h3>{x.title}</h3>
                <p>{x.meta}</p>
              </div>
              {x.state && <span>{x.state}</span>}
              <button>सम्पादन</button>
            </article>
          ))}
        </div>
      </section>
    </Shell>
  );
}
