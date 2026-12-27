/** Euclid Archive: adaptive training uses only confirmed scores; with no evidence it clearly shows a neutral prior instead of faking an ability conclusion. */
import { t, translateMessage } from "@/lib/i18n";
import {
  ArrowRight,
  BrainCircuit,
  ChevronRight,
  CirclePlus,
  GitBranch,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, isDesktop, toUserMessage } from "@/lib/api";
import "./AdaptiveTrainingWorkspace.css";
import { useNotify } from "@/lib/toast";
import { Toolbar } from "./Toolbar";

const reasonText = {
  upstream: "Shore up prerequisites first",
  weakness: "Target current weakness",
  stretch: "Stretch to harder problems",
  review: "Consolidate and review",
};

export function AdaptiveTrainingWorkspace({
  modeSwitch,
  openQuestion,
}: {
  modeSwitch: React.ReactNode;
  openQuestion: (id: string) => void;
}) {
  const notify = useNotify();
  const [profile, setProfile] = useState<MyEuclidAdaptiveProfile | null>(null);
  const [questions, setQuestions] = useState<MyEuclidQuestionBankQuestion[]>(
    []
  );
  const [nodeName, setNodeName] = useState("");
  const [nodeDescription, setNodeDescription] = useState("");
  const [edgeFrom, setEdgeFrom] = useState("");
  const [edgeTo, setEdgeTo] = useState("");
  const [questionId, setQuestionId] = useState("");
  const [nodeIds, setNodeIds] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState(0);
  const [discrimination, setDiscrimination] = useState(1);
  const [guessing, setGuessing] = useState(0);
  const [busy, setBusy] = useState(false);
  const refresh = async () => {
    if (!isDesktop) return;
    try {
      const [nextProfile, nextQuestions] = await Promise.all([
        api().adaptive.getProfile(),
        api().library.listQuestions({ limit: 500 }),
      ]);
      setProfile(nextProfile);
      setQuestions(nextQuestions);
    } catch (error) {
      notify(
        toUserMessage(
          error,
          t("Unable to read the local adaptive training archive.")
        )
      );
    }
  };
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    if (!edgeFrom && profile?.nodes[0]) setEdgeFrom(profile.nodes[0].id);
    if (!edgeTo && profile?.nodes[1]) setEdgeTo(profile.nodes[1].id);
  }, [profile, edgeFrom, edgeTo]);
  const abilities = useMemo(
    () => new Map(profile?.abilities.map(item => [item.nodeId, item]) ?? []),
    [profile]
  );
  const addNode = async () => {
    if (!isDesktop || !nodeName.trim()) return;
    try {
      setBusy(true);
      await api().adaptive.saveNode({
        name: nodeName,
        description: nodeDescription,
      });
      setNodeName("");
      setNodeDescription("");
      await refresh();
      notify(t("Knowledge node written to the local dependency graph."));
    } catch (error) {
      notify(toUserMessage(error, t("Failed to save the knowledge node.")));
    } finally {
      setBusy(false);
    }
  };
  const addEdge = async () => {
    if (!isDesktop || !edgeFrom || !edgeTo) return;
    try {
      setBusy(true);
      await api().adaptive.saveEdge({
        prerequisiteNodeId: edgeFrom,
        dependentNodeId: edgeTo,
        strength: 1,
      });
      await refresh();
      notify(
        t(
          "Knowledge dependency saved: prerequisite nodes will appear first in recommendations."
        )
      );
    } catch (error) {
      notify(
        toUserMessage(error, t("Failed to save the knowledge dependency."))
      );
    } finally {
      setBusy(false);
    }
  };
  const saveParameter = async () => {
    if (!isDesktop || !questionId || !nodeIds.length) return;
    try {
      setBusy(true);
      await api().adaptive.saveItemParameter({
        questionId,
        difficulty,
        discrimination,
        guessing,
        source: "manual",
        nodeIds,
      });
      await refresh();
      notify(t("Question IRT parameters and knowledge mapping saved."));
    } catch (error) {
      notify(toUserMessage(error, t("Failed to save IRT parameters.")));
    } finally {
      setBusy(false);
    }
  };
  if (!isDesktop)
    return (
      <>
        <Toolbar title={t("Training sessions")}>{modeSwitch}</Toolbar>
        <div className="view-shell">
          <div className="review-empty">
            <BrainCircuit size={32} />
            <h3>
              {t("The browser preview doesn't compute personal ability.")}
            </h3>
            <p>
              {t(
                "The knowledge graph, IRT parameters and ability snapshots are computed only in the desktop app's local SQLite; the browser never reads training evidence."
              )}
            </p>
          </div>
        </div>
      </>
    );
  return (
    <>
      <Toolbar title={t("Training sessions")}>{modeSwitch}</Toolbar>
      <div className="view-shell adaptive-view">
        <div className="adaptive-notice">
          <Target size={18} />
          <p>
            {translateMessage(
              profile?.notice ?? "Reading local ability evidence…"
            )}
          </p>
        </div>
        <div className="adaptive-grid">
          <section className="adaptive-card graph-card">
            <div className="adaptive-card-head">
              <div>
                <h4>{t("Knowledge dependency graph")}</h4>
              </div>
              <GitBranch size={18} />
            </div>
            <div className="node-list">
              {profile?.nodes.length ? (
                profile.nodes.map(node => {
                  const ability = abilities.get(node.id);
                  return (
                    <article key={node.id}>
                      <div>
                        <strong>{node.name}</strong>
                        <small>
                          {node.description || t("No node description")}
                        </small>
                      </div>
                      <span
                        className={ability?.evidenceCount ? "is-evidenced" : ""}
                      >
                        {ability?.evidenceCount
                          ? t(
                              "θ {0} · {1} pieces of evidence",
                              ability.theta.toFixed(2),
                              ability.evidenceCount
                            )
                          : t("Neutral prior")}
                      </span>
                    </article>
                  );
                })
              ) : (
                <p className="adaptive-empty">
                  {t(
                    "Start by creating knowledge nodes, such as “recurrence relations”, “invariants” and “mathematical induction”."
                  )}
                </p>
              )}
            </div>
            <div className="edge-list">
              {profile?.edges.length ? (
                profile.edges.map(edge => (
                  <div key={edge.id}>
                    <span>
                      {profile.nodes.find(
                        node => node.id === edge.prerequisiteNodeId
                      )?.name ?? t("Unknown node")}
                    </span>
                    <ArrowRight size={14} />
                    <strong>
                      {profile.nodes.find(
                        node => node.id === edge.dependentNodeId
                      )?.name ?? t("Unknown node")}
                    </strong>
                  </div>
                ))
              ) : (
                <small>
                  {t(
                    "No dependencies configured yet. Dependencies are used to recommend upstream remedial questions before a weakness appears."
                  )}
                </small>
              )}
            </div>
            <div className="node-form">
              <input
                value={nodeName}
                onChange={event => setNodeName(event.target.value)}
                placeholder={t("New knowledge node name")}
              />
              <input
                value={nodeDescription}
                onChange={event => setNodeDescription(event.target.value)}
                placeholder={t("Node description (optional)")}
              />
              <button
                className="secondary-button"
                disabled={busy || !nodeName.trim()}
                onClick={() => void addNode()}
              >
                <CirclePlus size={14} /> {t("Add node")}
              </button>
            </div>
            {(profile?.nodes.length ?? 0) >= 2 && (
              <div className="edge-form">
                <select
                  value={edgeFrom}
                  onChange={event => setEdgeFrom(event.target.value)}
                >
                  {profile!.nodes.map(node => (
                    <option key={node.id} value={node.id}>
                      {node.name}
                    </option>
                  ))}
                </select>
                <ArrowRight size={14} />
                <select
                  value={edgeTo}
                  onChange={event => setEdgeTo(event.target.value)}
                >
                  {profile!.nodes.map(node => (
                    <option key={node.id} value={node.id}>
                      {node.name}
                    </option>
                  ))}
                </select>
                <button
                  className="secondary-button"
                  disabled={busy || edgeFrom === edgeTo}
                  onClick={() => void addEdge()}
                >
                  {t("Create dependency")}
                </button>
              </div>
            )}
          </section>
          <section className="adaptive-card parameter-card">
            <div className="adaptive-card-head">
              <div>
                <h4>{t("Question item parameters")}</h4>
              </div>
              <SlidersHorizontal size={18} />
            </div>
            <p className="adaptive-copy">
              {t(
                "Link published questions to knowledge nodes. When not set by hand, the system only generates heuristic initial values from the question bank difficulty, clearly marked in the interface."
              )}
            </p>
            <label>
              {t("Question")}
              <select
                value={questionId}
                onChange={event => setQuestionId(event.target.value)}
              >
                <option value="">{t("Choose a published question")}</option>
                {questions.map(question => (
                  <option key={question.id} value={question.id}>
                    {question.sourceName} · {question.label} ·{" "}
                    {translateMessage(question.title)}
                  </option>
                ))}
              </select>
            </label>
            <div className="parameter-inputs">
              <label>
                {t("Difficulty b")}
                <input
                  type="number"
                  min="-4"
                  max="4"
                  step="0.1"
                  value={difficulty}
                  onChange={event => setDifficulty(Number(event.target.value))}
                />
              </label>
              <label>
                {t("Discrimination a")}
                <input
                  type="number"
                  min="0.1"
                  max="4"
                  step="0.1"
                  value={discrimination}
                  onChange={event =>
                    setDiscrimination(Number(event.target.value))
                  }
                />
              </label>
              <label>
                {t("Guessing c")}
                <input
                  type="number"
                  min="0"
                  max="0.49"
                  step="0.01"
                  value={guessing}
                  onChange={event => setGuessing(Number(event.target.value))}
                />
              </label>
            </div>
            <div className="mapping-list">
              <strong>{t("Knowledge mapping (at least one)")}</strong>
              {profile?.nodes.map(node => (
                <label key={node.id}>
                  <input
                    type="checkbox"
                    checked={nodeIds.includes(node.id)}
                    onChange={() =>
                      setNodeIds(current =>
                        current.includes(node.id)
                          ? current.filter(id => id !== node.id)
                          : [...current, node.id]
                      )
                    }
                  />{" "}
                  {node.name}
                </label>
              ))}
            </div>
            <button
              className="primary-button wide-button"
              disabled={busy || !questionId || !nodeIds.length}
              onClick={() => void saveParameter()}
            >
              {t("Save IRT parameters and mapping")}
            </button>
          </section>
        </div>
        <section className="adaptive-card recommendation-card">
          <div className="adaptive-card-head">
            <div>
              <h4>{t("Targeted drill suggestions")}</h4>
            </div>
            <BrainCircuit size={18} />
          </div>
          {profile?.recommendations.length ? (
            <div className="recommendation-list">
              {profile.recommendations.map((item, index) => (
                <article key={`${item.question.id}-${item.reason}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <p>
                      {t(reasonText[item.reason])} · {item.targetNodeName}
                    </p>
                    <h5>
                      {item.question.sourceName} · {item.question.label} ·{" "}
                      {translateMessage(item.question.title)}
                    </h5>
                    <small>
                      {t(
                        "Predicted accuracy {0}% · {1} · Difficulty {2}/5",
                        Math.round(item.predictedProbability * 100),
                        t(item.question.primaryTopic),
                        item.question.difficulty ?? "—"
                      )}
                    </small>
                  </div>
                  <button
                    className="row-action"
                    onClick={() => openQuestion(item.question.id)}
                  >
                    {t("Train")} <ChevronRight size={15} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="adaptive-empty">
              <Target size={24} />
              <p>
                {t(
                  "Once knowledge nodes, question mappings and at least one confirmed score exist, explainable recommendations appear here in the order “shore up prerequisites — consolidate current — stretch to harder”."
                )}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
