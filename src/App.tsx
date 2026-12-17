
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  Plus,
  Minus,
  ArrowRight,
  Instagram,
  Settings as SettingsIcon,
  Package,
  LogOut,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";

import { hasSupabase, supabase } from "./lib/supabase";
import { demoCategories, demoProducts, demoSettings } from "./data/demo";
import type { Category, Product, Settings } from "./types";

type CartLine = {
  product: Product;
  qty: number;
  variant: string;
};

const money = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const blankProduct = (): Partial<Product> => ({
  name: "",
  slug: "",
  description: "",
  price: 0,
  image_url: "",
  variants: [],
  stock: 0,
  featured: false,
  active: true,
});

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );

export default function App() {
  const [products, setProducts] = useState<Product[]>(
    hasSupabase ? [] : demoProducts
  );

  const [categories, setCategories] = useState<Category[]>(
    hasSupabase ? [] : demoCategories
  );

  const [settings, setSettings] = useState<Settings>(demoSettings);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [sort, setSort] = useState("featured");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [variant, setVariant] = useState("");
  const [admin, setAdmin] = useState(
    location.pathname.startsWith("/admin")
  );
  const [session, setSession] = useState<any>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [adminTab, setAdminTab] = useState<
    "products" | "categories" | "settings"
  >("products");
  const [notice, setNotice] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onPop = () =>
      setAdmin(location.pathname.startsWith("/admin"));

    window.addEventListener("popstate", onPop);

    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    let active = true;
    let authSubscription: { unsubscribe: () => void } | undefined;

    const loadData = async () => {
      if (!supabase) {
        if (active) setLoading(false);
        return;
      }

      try {
        const [
          { data: ps, error: productError },
          { data: cs, error: categoryError },
          { data: ss },
          { data: authData },
        ] = await Promise.all([
          supabase
            .from("products")
            .select("*,category:categories(*)")
            .order("created_at", { ascending: false }),

          supabase
            .from("categories")
            .select("*")
            .order("sort_order"),

          supabase
            .from("store_settings")
            .select("*")
            .eq("id", 1)
            .maybeSingle(),

          supabase.auth.getSession(),
        ]);

        if (!active) return;

        if (productError) {
          console.error("Erro ao carregar produtos:", productError);
        } else if (ps) {
          setProducts(ps as Product[]);
        }

        if (categoryError) {
          console.error("Erro ao carregar categorias:", categoryError);
        } else if (cs) {
          setCategories(cs as Category[]);
        }

        if (ss) setSettings(ss as Settings);

        setSession(authData.session);
      } catch (error) {
        console.error("Erro ao carregar dados:", error);
      } finally {
        if (active) setLoading(false);
      }

      const { data } = supabase.auth.onAuthStateChange(
        (_event, newSession) => {
          if (active) setSession(newSession);
        }
      );

      authSubscription = data.subscription;
    };

    loadData();

    return () => {
      active = false;
      authSubscription?.unsubscribe();
    };
  }, []);

  const visible = useMemo(
    () =>
      products
        .filter(
          (p) =>
            p.active &&
            (category === "Todas" ||
              p.category?.name === category ||
              categories.find((c) => c.id === p.category_id)?.name ===
                category) &&
            (p.name + " " + p.description)
              .toLowerCase()
              .includes(query.toLowerCase())
        )
        .sort((a, b) =>
          sort === "price-low"
            ? a.price - b.price
            : sort === "price-high"
              ? b.price - a.price
              : sort === "name"
                ? a.name.localeCompare(b.name)
                : Number(b.featured) - Number(a.featured)
        ),
    [products, category, query, sort, categories]
  );

  const total = cart.reduce(
    (s, l) => s + l.product.price * l.qty,
    0
  );

  const addToCart = (p: Product, v = "") => {
    setCart((old) => {
      const i = old.findIndex(
        (l) => l.product.id === p.id && l.variant === v
      );

      if (i >= 0) {
        return old.map((l, n) =>
          n === i ? { ...l, qty: l.qty + 1 } : l
        );
      }

      return [...old, { product: p, qty: 1, variant: v }];
    });

    setSelected(null);
    setCartOpen(true);
  };

  const changeQty = (id: string, v: string, delta: number) =>
    setCart((old) =>
      old
        .map((l) =>
          l.product.id === id && l.variant === v
            ? { ...l, qty: Math.max(0, l.qty + delta) }
            : l
        )
        .filter((l) => l.qty > 0)
    );

  const checkout = () => {
    if (!settings.whatsapp) {
      setNotice("Configure o WhatsApp no painel administrativo.");
      return;
    }

    if (total < Number(settings.minimum_order || 0)) {
      setNotice(
        `O pedido mínimo é ${money(Number(settings.minimum_order))}.`
      );
      return;
    }

    const lines = cart
      .map(
        (l) =>
          `• ${l.qty}x ${l.product.name}${
            l.variant ? " (" + l.variant + ")" : ""
          } — ${money(l.product.price * l.qty)}`
      )
      .join("\n");

    const msg = `Olá! Gostaria de fazer este pedido:\n\n${lines}\n\nTotal: ${money(
      total
    )}\n\nPode me ajudar com a disponibilidade e entrega?`;

    window.open(
      `https://wa.me/${settings.whatsapp.replace(
        /\D/g,
        ""
      )}?text=${encodeURIComponent(msg)}`,
      "_blank"
    );
  };

  const goAdmin = () => {
    history.pushState({}, "", "/admin");
    setAdmin(true);
    setMobileMenu(false);
  };

  const goStore = () => {
    history.pushState({}, "", "/");
    setAdmin(false);
  };

  const login = async (e: FormEvent) => {
    e.preventDefault();

    if (!supabase) {
      setLoginError("Configure o Supabase para habilitar o painel.");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPass,
    });

    if (error) setLoginError(error.message);
    else setLoginError("");
  };

  const logout = async () => {
    await supabase?.auth.signOut();
    setSession(null);
  };

  const refresh = async () => {
    if (!supabase) return;

    const [
      { data: ps, error: productError },
      { data: cs, error: categoryError },
      { data: ss },
    ] = await Promise.all([
      supabase
        .from("products")
        .select("*,category:categories(*)")
        .order("created_at", { ascending: false }),

      supabase
        .from("categories")
        .select("*")
        .order("sort_order"),

      supabase
        .from("store_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle(),
    ]);

    if (productError) {
      setNotice("Erro ao atualizar produtos: " + productError.message);
      return;
    }

    if (categoryError) {
      setNotice("Erro ao atualizar categorias: " + categoryError.message);
      return;
    }

    if (ps) setProducts(ps as Product[]);
    if (cs) setCategories(cs as Category[]);
    if (ss) setSettings(ss as Settings);
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();

    if (!supabase || !editing) return;

    setSaving(true);

    const payload = {
      name: String(editing.name || "").trim(),
      slug: String(
        editing.slug || slugify(editing.name || "produto")
      ).trim(),
      description: String(editing.description || ""),
      price: Number(editing.price || 0),
      compare_at_price:
        editing.compare_at_price == null
          ? null
          : Number(editing.compare_at_price),
      image_url: String(editing.image_url || ""),
      images: Array.isArray(editing.images) ? editing.images : [],
      category_id: editing.category_id || null,
      variants: Array.isArray(editing.variants)
        ? editing.variants
        : [],
      stock: Number(editing.stock || 0),
      featured: Boolean(editing.featured),
      active: editing.active !== false,
      updated_at: new Date().toISOString(),
    };

    const result =
      editing.id && isUuid(String(editing.id))
        ? await supabase
            .from("products")
            .update(payload)
            .eq("id", editing.id)
        : await supabase.from("products").insert(payload);

    setSaving(false);

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    setEditing(null);
    await refresh();
    setNotice("Produto salvo com sucesso.");
  };

  const uploadImage = async (file?: File) => {
    if (!file || !supabase) return;

    const ext = file.name.split(".").pop() || "jpg";
    const path = `${Date.now()}-${slugify(file.name)}.${ext}`;

    const { error } = await supabase.storage
      .from("product-images")
      .upload(path, file, { upsert: true });

    if (error) {
      setNotice(error.message);
      return;
    }

    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(path);

    setEditing((p) =>
      p ? { ...p, image_url: data.publicUrl } : p
    );
  };

  // FUNÇÃO DE EXCLUSÃO CORRIGIDA
  const deleteProduct = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir este produto?")) {
      return;
    }

    // Produtos de demonstração, como p1, p2, p5:
    // são removidos da lista local, sem enviar o ID ao Supabase.
    if (!supabase || !isUuid(id)) {
      setProducts((current) =>
        current.filter((product) => product.id !== id)
      );

      setCart((current) =>
        current.filter((item) => item.product.id !== id)
      );

      setNotice("Produto removido com sucesso!");
      return;
    }

    // Produtos reais cadastrados no Supabase:
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", id);

    if (error) {
      setNotice("Erro ao excluir produto: " + error.message);
      return;
    }

    setProducts((current) =>
      current.filter((product) => product.id !== id)
    );

    setCart((current) =>
      current.filter((item) => item.product.id !== id)
    );

    setNotice("Produto excluído com sucesso!");
  };

  const saveSettings = async (e: FormEvent) => {
    e.preventDefault();

    if (!supabase) return;

    const { error } = await supabase
      .from("store_settings")
      .upsert({ ...settings, id: 1 });

    setNotice(
      error ? error.message : "Configurações salvas."
    );
  };

  const addCategory = async (e: FormEvent) => {
    e.preventDefault();

    if (!supabase || !categoryName.trim()) return;

    const { error } = await supabase.from("categories").insert({
      name: categoryName,
      slug: slugify(categoryName),
      sort_order: categories.length + 1,
    });

    setNotice(error ? error.message : "Categoria criada.");
    setCategoryName("");

    if (!error) await refresh();
  };

  const deleteCategory = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta categoria?")) {
      return;
    }

    if (!supabase || !isUuid(id)) {
      setCategories((current) =>
        current.filter((category) => category.id !== id)
      );

      setNotice("Categoria removida da demonstração.");
      return;
    }

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id);

    if (error) {
      setNotice("Erro ao excluir categoria: " + error.message);
      return;
    }

    await refresh();
    setNotice("Categoria excluída.");
  };

  if (admin) {
    return (
      <div className="admin-shell">
        <aside className="admin-side">
          <div className="brand admin-brand" onClick={goStore}>
            ANNA<span> BOLSAS & ACESSÓRIOS</span>
          </div>

          <p className="eyebrow">ADMINISTRAÇÃO</p>

          <button
            className={
              adminTab === "products"
                ? "side-link active"
                : "side-link"
            }
            onClick={() => setAdminTab("products")}
          >
            <Package size={17} /> Produtos
          </button>

          <button
            className={
              adminTab === "categories"
                ? "side-link active"
                : "side-link"
            }
            onClick={() => setAdminTab("categories")}
          >
            <Menu size={17} /> Categorias
          </button>

          <button
            className={
              adminTab === "settings"
                ? "side-link active"
                : "side-link"
            }
            onClick={() => setAdminTab("settings")}
          >
            <SettingsIcon size={17} /> Configurações
          </button>

          <div className="side-bottom">
            <button className="side-link" onClick={goStore}>
              ← Ver loja
            </button>

            {session && (
              <button className="side-link" onClick={logout}>
                <LogOut size={17} /> Sair
              </button>
            )}
          </div>
        </aside>

        <main className="admin-main">
          {!session ? (
            <div className="login-wrap">
              <div className="login-card">
                <div className="brand">
                  ANNA<span> ADMIN</span>
                </div>

                <h1>Acesse seu painel</h1>
                <p>Entre com seu usuário administrador.</p>

                <form onSubmit={login}>
                  <label>
                    E-mail
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) =>
                        setLoginEmail(e.target.value)
                      }
                    />
                  </label>

                  <label>
                    Senha
                    <input
                      type="password"
                      required
                      value={loginPass}
                      onChange={(e) =>
                        setLoginPass(e.target.value)
                      }
                    />
                  </label>

                  {loginError && (
                    <p className="error">{loginError}</p>
                  )}

                  <button className="btn primary full">
                    Entrar
                  </button>
                </form>

                {!hasSupabase && (
                  <p className="hint">
                    Configure as variáveis do Supabase para
                    habilitar o acesso.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">PAINEL DA LOJA</p>
                  <h1>
                    {adminTab === "products"
                      ? "Produtos"
                      : adminTab === "categories"
                        ? "Categorias"
                        : "Configurações"}
                  </h1>
                </div>

                {adminTab === "products" && (
                  <button
                    className="btn primary"
                    onClick={() => setEditing(blankProduct())}
                  >
                    <Plus size={17} /> Novo produto
                  </button>
                )}
              </div>

              {!hasSupabase && (
                <div className="notice">
                  Modo demonstração: conecte o Supabase para salvar
                  alterações permanentemente.
                </div>
              )}

              {notice && (
                <div
                  className="notice"
                  onClick={() => setNotice("")}
                >
                  {notice} <X size={14} />
                </div>
              )}

              {adminTab === "products" && (
                <div className="panel">
                  <div className="table-head">
                    <span>Produto</span>
                    <span>Categoria</span>
                    <span>Preço</span>
                    <span>Estoque</span>
                    <span>Ações</span>
                  </div>

                  {products.map((p) => (
                    <div className="table-row" key={p.id}>
                      <div className="product-cell">
                        <img src={p.image_url} />
                        <b>{p.name}</b>
                      </div>

                      <span>
                        {categories.find(
                          (c) => c.id === p.category_id
                        )?.name ||
                          p.category?.name ||
                          "—"}
                      </span>

                      <span>{money(p.price)}</span>
                      <span>{p.stock}</span>

                      <div className="actions">
                        <button
                          onClick={() =>
                            setEditing({
                              ...p,
                              variants: p.variants || [],
                            })
                          }
                          title="Editar produto"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => deleteProduct(p.id)}
                          title="Excluir produto"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {adminTab === "categories" && (
                <div className="panel">
                  <form
                    className="inline-form"
                    onSubmit={addCategory}
                  >
                    <input
                      placeholder="Nome da nova categoria"
                      value={categoryName}
                      onChange={(e) =>
                        setCategoryName(e.target.value)
                      }
                    />

                    <button className="btn primary">
                      Adicionar
                    </button>
                  </form>

                  {categories.map((c) => (
                    <div className="category-row" key={c.id}>
                      <span>{c.name}</span>

                      <button
                        onClick={() => deleteCategory(c.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {adminTab === "settings" && (
                <form
                  className="panel settings-form"
                  onSubmit={saveSettings}
                >
                  <label>
                    Nome da loja
                    <input
                      value={settings.store_name}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          store_name: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Frase de destaque
                    <input
                      value={settings.tagline}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          tagline: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    WhatsApp (DDI + DDD + número)
                    <input
                      placeholder="5585999999999"
                      value={settings.whatsapp}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          whatsapp: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Instagram (URL)
                    <input
                      value={settings.instagram}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          instagram: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Pedido mínimo (R$)
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      value={settings.minimum_order}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          minimum_order: Number(e.target.value),
                        })
                      }
                    />
                  </label>

                  <label>
                    Faixa de anúncio
                    <input
                      value={settings.announcement}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          announcement: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Mensagem de entrega
                    <textarea
                      value={settings.shipping_message}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          shipping_message: e.target.value,
                        })
                      }
                    />
                  </label>

                  <button className="btn primary">
                    Salvar configurações
                  </button>
                </form>
              )}
            </>
          )}
        </main>

        {editing && (
          <div
            className="modal-backdrop"
            onClick={() => setEditing(null)}
          >
            <div
              className="edit-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-title">
                <h2>
                  {editing.id ? "Editar produto" : "Novo produto"}
                </h2>

                <button onClick={() => setEditing(null)}>
                  <X />
                </button>
              </div>

              <form onSubmit={saveProduct}>
                <label>
                  Nome
                  <input
                    required
                    value={editing.name || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        name: e.target.value,
                        slug: slugify(e.target.value),
                      })
                    }
                  />
                </label>

                <label>
                  Descrição
                  <textarea
                    value={editing.description || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        description: e.target.value,
                      })
                    }
                  />
                </label>

                <div className="two-fields">
                  <label>
                    Preço (R$)
                    <input
                      type="number"
                      step=".01"
                      min="0"
                      required
                      value={editing.price ?? 0}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          price: Number(e.target.value),
                        })
                      }
                    />
                  </label>

                  <label>
                    Estoque
                    <input
                      type="number"
                      min="0"
                      value={editing.stock ?? 0}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          stock: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>

                <label>
                  Categoria
                  <select
                    value={editing.category_id || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        category_id: e.target.value || null,
                      })
                    }
                  >
                    <option value="">Sem categoria</option>

                    {categories.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Variações (separe por vírgula)
                  <input
                    value={(editing.variants || []).join(", ")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        variants: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </label>

                <label>
                  Imagem do produto
                  <input
                    value={editing.image_url || ""}
                    placeholder="URL da imagem"
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        image_url: e.target.value,
                      })
                    }
                  />
                </label>

                <label className="upload-label">
                  <Upload size={16} /> Enviar imagem do computador

                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) =>
                      uploadImage(e.target.files?.[0])
                    }
                  />
                </label>

                {editing.image_url && (
                  <img
                    className="preview-img"
                    src={editing.image_url}
                  />
                )}

                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.featured)}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        featured: e.target.checked,
                      })
                    }
                  />
                  Produto em destaque
                </label>

                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={editing.active !== false}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        active: e.target.checked,
                      })
                    }
                  />
                  Produto ativo na loja
                </label>

                <button
                  className="btn primary full"
                  disabled={saving}
                >
                  {saving ? "Salvando..." : "Salvar produto"}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="store">
      <div className="announcement">
        {settings.announcement}
      </div>

      <header className="header">
        <button
          className="icon-btn mobile-only"
          onClick={() => setMobileMenu(!mobileMenu)}
        >
          {mobileMenu ? <X /> : <Menu />}
        </button>

        <div className="brand" onClick={goStore}>
          {settings.store_name.split(" ")[0].toUpperCase()}
          <span> BOLSAS & ACESSÓRIOS</span>
        </div>

        <nav className={mobileMenu ? "nav open" : "nav"}>
          <a
            href="#inicio"
            onClick={() => setMobileMenu(false)}
          >
            Início
          </a>

          <a
            href="#catalogo"
            onClick={() => setMobileMenu(false)}
          >
            Catálogo
          </a>

          <a
            href="#sobre"
            onClick={() => setMobileMenu(false)}
          >
            Sobre
          </a>
        </nav>

        <div className="header-actions">
          <button
            className="icon-btn"
            onClick={() =>
              document.getElementById("search")?.focus()
            }
            aria-label="Buscar"
          >
            <Search />
          </button>

          <button
            className="icon-btn cart-trigger"
            onClick={() => setCartOpen(true)}
            aria-label="Carrinho"
          >
            <ShoppingBag />
            <span>
              {cart.reduce((s, l) => s + l.qty, 0)}
            </span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero-copy">
            <p className="eyebrow">CURADORIA DE ESTILO</p>

            <h1>
              O detalhe que
              <br />
              <em>transforma</em> tudo.
            </h1>

            <p>{settings.tagline}</p>

            <a className="btn dark" href="#catalogo">
              Descobrir coleção <ArrowRight size={17} />
            </a>
          </div>

          <div className="hero-image">
            <img
              src="https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1200&q=90"
              alt="Bolsa feminina em destaque"
            />

            <div className="hero-stamp">
              ESTILO
              <br />
              ATEMPORAL
            </div>
          </div>
        </section>

        <section className="benefits">
          <div>
            <span>01</span>
            <b>Peças selecionadas</b>
            <small>Detalhes que fazem diferença</small>
          </div>

          <div>
            <span>02</span>
            <b>Atendimento próximo</b>
            <small>Fale diretamente com a loja</small>
          </div>

          <div>
            <span>03</span>
            <b>Compra descomplicada</b>
            <small>Seu pedido pelo WhatsApp</small>
          </div>
        </section>

        <section className="catalog section" id="catalogo">
          <div className="section-heading">
            <div>
              <p className="eyebrow">ENCONTRE SEU ESTILO</p>
              <h2>
                Nosso catálogo<span>.</span>
              </h2>
            </div>

            <p>
              Peças para acompanhar você em todos os momentos.
            </p>
          </div>

          <div className="toolbar">
            <div className="search-box">
              <Search size={18} />

              <input
                id="search"
                placeholder="Buscar produto..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="featured">Em destaque</option>
              <option value="price-low">Menor preço</option>
              <option value="price-high">Maior preço</option>
              <option value="name">Nome A–Z</option>
            </select>
          </div>

          <div className="category-pills">
            <button
              className={category === "Todas" ? "selected" : ""}
              onClick={() => setCategory("Todas")}
            >
              Todas
            </button>

            {categories.map((c) => (
              <button
                key={c.id}
                className={
                  category === c.name ? "selected" : ""
                }
                onClick={() => setCategory(c.name)}
              >
                {c.name}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="empty">Carregando catálogo...</p>
          ) : (
            <div className="product-grid">
              {visible.map((p) => (
                <article className="product-card" key={p.id}>
                  <button
                    className="product-image"
                    onClick={() => {
                      setSelected(p);
                      setVariant(p.variants?.[0] || "");
                    }}
                  >
                    <img
                      src={
                        p.image_url ||
                        "https://placehold.co/600x700?text=Produto"
                      }
                      alt={p.name}
                    />

                    {p.stock <= 0 && (
                      <span className="sold-out">
                        Esgotado
                      </span>
                    )}

                    {p.featured && (
                      <span className="featured-tag">
                        DESTAQUE
                      </span>
                    )}
                  </button>

                  <div className="product-info">
                    <p>
                      {categories.find(
                        (c) => c.id === p.category_id
                      )?.name ||
                        p.category?.name ||
                        "Coleção"}
                    </p>

                    <h3>{p.name}</h3>

                    <div className="price-row">
                      <b>{money(p.price)}</b>

                      {p.compare_at_price && (
                        <del>{money(p.compare_at_price)}</del>
                      )}
                    </div>

                    <button
                      className="add-btn"
                      disabled={p.stock <= 0}
                      onClick={() => {
                        setSelected(p);
                        setVariant(p.variants?.[0] || "");
                      }}
                    >
                      {p.stock <= 0
                        ? "Indisponível"
                        : "Ver produto"}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {visible.length === 0 && !loading && (
            <p className="empty">
              Não encontramos produtos com esses filtros.
            </p>
          )}
        </section>

        <section className="about" id="sobre">
          <p className="eyebrow">
            ANNA BOLSAS & ACESSÓRIOS
          </p>

          <h2>Seu estilo, do seu jeito.</h2>

          <p>{settings.shipping_message}</p>

          {settings.instagram && (
            <a
              href={settings.instagram}
              target="_blank"
              rel="noreferrer"
            >
              <Instagram size={17} /> Acompanhe no Instagram
            </a>
          )}
        </section>
      </main>

      <footer>
        <div className="brand">
          ANNA<span> BOLSAS & ACESSÓRIOS</span>
        </div>

        <p>Escolhas especiais para todos os dias.</p>

        <button onClick={goAdmin}>
          Acesso administrativo
        </button>

        <small>
          © {new Date().getFullYear()} {settings.store_name}.
          Todos os direitos reservados.
        </small>
      </footer>

      {selected && (
        <div
          className="modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <div
            className="product-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelected(null)}
            >
              <X />
            </button>

            <img
              src={selected.image_url}
              alt={selected.name}
            />

            <div className="product-modal-copy">
              <p className="eyebrow">
                DETALHES DO PRODUTO
              </p>

              <h2>{selected.name}</h2>

              <b className="modal-price">
                {money(selected.price)}
              </b>

              <p>{selected.description}</p>

              {selected.variants?.length > 0 && (
                <label>
                  Escolha uma opção

                  <select
                    value={variant}
                    onChange={(e) =>
                      setVariant(e.target.value)
                    }
                  >
                    {selected.variants.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              )}

              <p className="stock-note">
                {selected.stock > 0
                  ? `${selected.stock} unidade(s) disponível(is)`
                  : "Produto esgotado"}
              </p>

              <button
                className="btn dark full"
                disabled={selected.stock <= 0}
                onClick={() =>
                  addToCart(selected, variant)
                }
              >
                Adicionar ao carrinho
              </button>
            </div>
          </div>
        </div>
      )}

      {cartOpen && (
        <div
          className="drawer-backdrop"
          onClick={() => setCartOpen(false)}
        >
          <aside
            className="cart-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <h2>Seu carrinho</h2>

              <button onClick={() => setCartOpen(false)}>
                <X />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="empty-cart">
                <ShoppingBag size={34} />

                <p>Seu carrinho está vazio.</p>

                <button
                  className="btn dark"
                  onClick={() => setCartOpen(false)}
                >
                  Continuar comprando
                </button>
              </div>
            ) : (
              <>
                <div className="cart-lines">
                  {cart.map((l) => (
                    <div
                      className="cart-line"
                      key={l.product.id + l.variant}
                    >
                      <img src={l.product.image_url} />

                      <div className="cart-line-info">
                        <b>{l.product.name}</b>
                        <small>{l.variant}</small>

                        <strong>
                          {money(l.product.price * l.qty)}
                        </strong>

                        <div className="qty">
                          <button
                            onClick={() =>
                              changeQty(
                                l.product.id,
                                l.variant,
                                -1
                              )
                            }
                          >
                            <Minus size={13} />
                          </button>

                          <span>{l.qty}</span>

                          <button
                            onClick={() =>
                              changeQty(
                                l.product.id,
                                l.variant,
                                1
                              )
                            }
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-bottom">
                  <div>
                    <span>Subtotal</span>
                    <b>{money(total)}</b>
                  </div>

                  {settings.minimum_order > 0 && (
                    <small>
                      Pedido mínimo:{" "}
                      {money(Number(settings.minimum_order))}
                    </small>
                  )}

                  <button
                    className="btn dark full"
                    onClick={checkout}
                  >
                    Finalizar pelo WhatsApp{" "}
                    <ArrowRight size={17} />
                  </button>

                  <p>{settings.shipping_message}</p>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {notice && (
        <div
          className="toast"
          onClick={() => setNotice("")}
        >
          {notice} <X size={14} />
        </div>
      )}
    </div>
  );
}
