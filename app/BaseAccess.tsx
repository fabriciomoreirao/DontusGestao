"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Database } from "lucide-react";
import { PeopleDirectoryProvider } from "@/app/SearchablePeopleSelect";
import {
  SupportAccessReasonModal,
  type SupportAccessReason,
} from "@/app/SupportAccessPanels";
import { dontusIntegrationApi as api } from "@/lib/dontus-integration-api";
import {
  baseIdentification,
  recordBaseIdentification,
  type BaseAccessCustomer,
} from "@/lib/base-access";

type AccessContext = {
  clientId?: string;
  customerId?: string | null;
  customerName?: string;
  title?: string;
  clients?: { id: string; name: string; key?: string }[];
};
type Selection = AccessContext & { identification: string; key: number };
type AccessUser = {
  id: number;
  name: string;
  username: string;
  email: string;
  active: boolean;
  canAccess: boolean;
  isSupervisor: boolean;
};
type Users = {
  identification: string;
  customerName: string;
  users: AccessUser[];
  page: number;
  totalPages: number;
  total: number;
};
const Context = createContext<{
  allowed: boolean;
  open: (context: AccessContext) => void;
} | null>(null);
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Não foi possível acessar a base.";

export function OperationsContextProvider({
  people,
  children,
  ...access
}: {
  people: { id: string; name: string }[];
  allowed: boolean;
  customers: BaseAccessCustomer[];
  children: ReactNode;
}) {
  return (
    <PeopleDirectoryProvider people={people}>
      <BaseAccessProvider {...access}>{children}</BaseAccessProvider>
    </PeopleDirectoryProvider>
  );
}

function BaseAccessProvider({
  allowed,
  customers,
  children,
}: {
  allowed: boolean;
  customers: BaseAccessCustomer[];
  children: ReactNode;
}) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const sequence = useRef(0);
  const open = useCallback(
    (context: AccessContext) => {
      if (!allowed) return;
      setSelection({
        ...context,
        identification: recordBaseIdentification(
          context.clientId ||
            (context.clients?.length === 1 ? context.clients[0].id : undefined),
          context.customerId,
          customers,
        ),
        key: ++sequence.current,
      });
    },
    [allowed, customers],
  );
  const value = useMemo(() => ({ allowed, open }), [allowed, open]);
  return (
    <Context.Provider value={value}>
      {children}
      {selection && allowed && (
        <BaseAccessModal
          key={selection.key}
          selection={selection}
          onClose={() => setSelection(null)}
        />
      )}
    </Context.Provider>
  );
}

export function BaseAccessButton({
  className = "secondary-button",
  ...context
}: AccessContext & { className?: string }) {
  const access = useContext(Context);
  if (!access) return null;
  return (
    <button
      type="button"
      className={`${className} contextual-base-access-button`}
      disabled={!access.allowed}
      title={
        access.allowed
          ? "Acessar a base do cliente"
          : "É necessária permissão para a funcionalidade de Acesso"
      }
      onClick={() => access.open(context)}
    >
      <Database size={16} /> Acessar base
    </button>
  );
}

function BaseAccessModal({
  selection,
  onClose,
}: {
  selection: Selection;
  onClose: () => void;
}) {
  const [identification, setIdentification] = useState(
    selection.identification,
  );
  const [manual, setManual] = useState(
    !selection.identification && (selection.clients?.length ?? 0) <= 1,
  );
  const [selectedClientKey, setSelectedClientKey] = useState(
    selection.clients?.length === 1 ? (selection.clients[0].key ?? "0") : "",
  );
  const [lookup, setLookup] = useState(selection.identification);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [users, setUsers] = useState<Users | null>(null);
  const [userId, setUserId] = useState("");
  const [reasons, setReasons] = useState<SupportAccessReason[]>([]);
  const [loadingReasons, setLoadingReasons] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(Boolean(lookup));
  const [lookupError, setLookupError] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [loginError, setLoginError] = useState("");
  const [opening, setOpening] = useState(false);
  const inFlight = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    api<SupportAccessReason[]>("access/reasons", undefined, controller.signal)
      .then(setReasons)
      .catch((error) => {
        if (!controller.signal.aborted) setReasonError(errorText(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingReasons(false);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!lookup) return;
    const controller = new AbortController();
    void api<Users>(
      "users",
      { identification: lookup, name: "", type: "", page, pageSize: 100 },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setUsers(result);
        const active = result.users.filter(
          (user) => user.active && user.canAccess,
        );
        setUserId(
          active.length === 1 && result.total === 1 ? String(active[0].id) : "",
        );
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLookupError(errorText(error));
          setManual(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingUsers(false);
      });
    return () => controller.abort();
  }, [lookup, page, revision]);
  const search = (requestedPage = 1) => {
    const id = baseIdentification(identification);
    if (!id) {
      setLookupError("Informe um ID válido, usando apenas números positivos.");
      return;
    }
    setLookupError("");
    setLoginError("");
    setUsers(null);
    setUserId("");
    setLoadingUsers(true);
    setLookup(id);
    setPage(requestedPage);
    setRevision((value) => value + 1);
  };
  const chosen =
    users?.identification === baseIdentification(identification)
      ? users.users.find(
          (user) => String(user.id) === userId && user.active && user.canAccess,
        )
      : undefined;
  const confirm = async (reasonId: string, justification: string) => {
    if (inFlight.current || !users || !chosen) return;
    inFlight.current = true;
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      inFlight.current = false;
      setLoginError(
        "Permita abrir novas abas neste navegador e tente acessar novamente.",
      );
      return;
    }
    popup.opener = null;
    popup.document.title = "Abrindo Dontus";
    popup.document.body.textContent = "Preparando acesso ao sistema Dontus…";
    setOpening(true);
    setLoginError("");
    try {
      const result = await api<{ url: string }>("users/login", {
        identification: users.identification,
        userId: chosen.id,
        reasonId,
        justification,
      });
      if (!popup.closed) popup.location.replace(result.url);
      onClose();
    } catch (error) {
      popup.close();
      setLoginError(errorText(error));
    } finally {
      inFlight.current = false;
      setOpening(false);
    }
  };
  return createPortal(
    <SupportAccessReasonModal
      userName={
        chosen?.name || chosen?.username || "Selecione um usuário da base"
      }
      customerName={
        users?.customerName || selection.customerName || selection.title || ""
      }
      identification={
        users?.identification || identification || "não encontrado"
      }
      reasons={reasons}
      loading={loadingReasons}
      busy={opening}
      error={loginError || lookupError || reasonError}
      onClose={onClose}
      onConfirm={(reasonId, justification) =>
        void confirm(reasonId, justification)
      }
      confirmDisabled={loadingUsers || !chosen}
      extraFields={
        <>
          {Boolean(selection.clients?.length) && (
            <label>
              Unidade da rede
              <select
                aria-label="Unidade da rede para acesso"
                value={selectedClientKey}
                disabled={opening}
                onChange={(event) => {
                  const client = selection.clients?.find(
                    (entry, index) =>
                      (entry.key ?? String(index)) === event.target.value,
                  );
                  const id = baseIdentification(client?.id);
                  setSelectedClientKey(event.target.value);
                  setIdentification(id);
                  setLookup(id);
                  setPage(1);
                  setRevision((value) => value + 1);
                  setUsers(null);
                  setUserId("");
                  setLookupError("");
                  setManual(Boolean(client && !id));
                  setLoadingUsers(Boolean(id));
                }}
              >
                <option value="">Selecione a unidade</option>
                {selection.clients?.map((client, index) => (
                  <option
                    key={client.key ?? String(index)}
                    value={client.key ?? String(index)}
                  >
                    {client.name} ·{" "}
                    {client.id ? `ID ${client.id}` : "ID não encontrado"}
                  </option>
                ))}
              </select>
            </label>
          )}
          {manual && (
            <p role="status" className="base-access-id-not-found">
              ID não encontrado no cadastro ou na consulta. Informe o ID
              manualmente para buscar a base.
            </p>
          )}
          <div className="base-access-id-row">
            <label>
              ID do cliente *
              <input
                aria-label="ID do cliente para acesso"
                inputMode="numeric"
                readOnly={!manual}
                value={identification}
                disabled={opening}
                onChange={(event) => {
                  setIdentification(event.target.value);
                  setLookup("");
                  setLoadingUsers(false);
                  setUsers(null);
                  setUserId("");
                }}
              />
            </label>
            {manual && (
              <button
                className="secondary-button"
                type="button"
                disabled={opening || loadingUsers}
                onClick={() => search()}
              >
                Buscar base
              </button>
            )}
          </div>
          <label>
            Usuário da base *
            <select
              aria-label="Usuário da base"
              value={userId}
              disabled={opening || loadingUsers || !users}
              onChange={(event) => setUserId(event.target.value)}
            >
              <option value="">
                {loadingUsers ? "Buscando usuários…" : "Selecione o usuário"}
              </option>
              {users?.users
                .filter((user) => user.active && user.canAccess)
                .map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name || user.username} ·{" "}
                    {user.isSupervisor ? "Supervisor" : "Comum"}
                  </option>
                ))}
            </select>
          </label>
          {users &&
            !users.users.some((user) => user.active && user.canAccess) && (
              <p role="status">
                Nenhum usuário com acesso ativo nesta página da base.
              </p>
            )}
          {users && users.totalPages > 1 && (
            <nav
              className="base-access-user-pages"
              aria-label="Páginas de usuários da base"
            >
              <button
                type="button"
                disabled={opening || loadingUsers || page <= 1}
                onClick={() => search(page - 1)}
              >
                Anterior
              </button>
              <span>
                Página {page} de {users.totalPages}
              </span>
              <button
                type="button"
                disabled={opening || loadingUsers || page >= users.totalPages}
                onClick={() => search(page + 1)}
              >
                Próxima
              </button>
            </nav>
          )}
        </>
      }
    />,
    document.querySelector(".app-shell") || document.body,
  );
}
