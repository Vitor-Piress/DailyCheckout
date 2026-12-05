import { Camera, ShoppingBag, Trash2, X } from "lucide-react";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../api/client";
import {
  createProduct,
  deleteProductImage,
  updateProduct,
  uploadProductImage,
} from "../../api/dailyCheckoutApi";
import type {
  Product,
  ProductCategory,
  UpdateProductInput,
} from "../../api/types";
import { Button } from "../../components/ui/Button";
import { CurrencyInput } from "../../components/ui/CurrencyInput";
import { FeedbackMessage } from "../../components/ui/FeedbackMessage";
import { IconButton } from "../../components/ui/IconButton";
import { ModalOverlay } from "../../components/ui/ModalOverlay";
import { InlineMutationProgress } from "../../components/ui/ProgressBar";
import { getApiErrorMessage } from "../../lib/errors";
import { productCategoryOptions } from "../../lib/formatters";
import {
  optimizeProductImage,
  PRODUCT_IMAGE_ACCEPT,
  resolveProductImageError,
  validateProductImageFile,
} from "./productImageUtils";
import { ProductThumbnail } from "./ProductThumbnail";

const fieldClass =
  "min-h-12 w-full rounded-[0.65rem] border border-[#c8d6ca] bg-white px-3.5 py-2.5 text-base font-normal text-[#23372a] focus-visible:outline-2 focus-visible:outline-[#2f6840]";

export function ProductFormModal({
  product,
  onClose,
  onSaved,
}: {
  product: Product | null;
  onClose: () => void;
  onSaved: (saved: Product, mode: "created" | "updated") => void;
}) {
  const [persistedProduct, setPersistedProduct] = useState<Product | null>(
    product,
  );
  const initialMode: "created" | "updated" = product ? "updated" : "created";
  const isEditing = Boolean(persistedProduct);

  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState<ProductCategory>(
    product?.category ?? "pomade",
  );
  const [priceCents, setPriceCents] = useState(product?.priceCents ?? 0);
  const [description, setDescription] = useState(product?.description ?? "");

  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittingLabel, setSubmittingLabel] = useState(
    "Cadastrando produto...",
  );
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  const displayedPreviewUrl =
    previewObjectUrl ??
    (!removeExistingImage ? (persistedProduct?.imageUrl ?? null) : null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const rawFile = event.target.files?.[0];
    event.target.value = "";
    if (!rawFile || submitting) return;

    const validationError = validateProductImageFile(rawFile);
    if (validationError) {
      setError(validationError);
      return;
    }

    const nextObjectUrl = URL.createObjectURL(rawFile);
    setPendingImageFile(rawFile);
    setPreviewObjectUrl(nextObjectUrl);
    setRemoveExistingImage(false);
    setError(null);
  }

  function handleRemovePhoto() {
    if (submitting) return;
    setPendingImageFile(null);
    setPreviewObjectUrl(null);
    if (persistedProduct?.imageUrl) {
      setRemoveExistingImage(true);
    }
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    if (!trimmedName) {
      setError("Informe o nome do produto.");
      return;
    }
    if (!Number.isFinite(priceCents) || priceCents < 1) {
      setError("Informe um preço maior que zero.");
      return;
    }

    if (persistedProduct) {
      let current = persistedProduct;
      const payload: UpdateProductInput = {};
      if (trimmedName !== current.name) {
        payload.name = trimmedName;
      }
      if (category !== current.category) {
        payload.category = category;
      }
      if (Math.trunc(priceCents) !== current.priceCents) {
        payload.priceCents = Math.trunc(priceCents);
      }
      const nextDescription = trimmedDescription || null;
      if (nextDescription !== (current.description ?? null)) {
        payload.description = nextDescription;
      }

      const hasDataChanges = Object.keys(payload).length > 0;
      const hasImageUpload = Boolean(pendingImageFile);
      const hasImageDelete =
        !pendingImageFile &&
        removeExistingImage &&
        Boolean(current.imageUrl);

      if (!hasDataChanges && !hasImageUpload && !hasImageDelete) {
        if (!product) {
          onSaved(current, "created");
        } else {
          onClose();
        }
        return;
      }

      setSubmitting(true);
      setError(null);
      try {
        if (hasDataChanges) {
          setSubmittingLabel("Salvando alterações...");
          current = await updateProduct(current.id, payload);
          setPersistedProduct(current);
        }

        if (hasImageUpload && pendingImageFile) {
          try {
            setSubmittingLabel("Otimizando foto...");
            const optimized = await optimizeProductImage(pendingImageFile);
            setSubmittingLabel("Enviando foto...");
            current = await uploadProductImage(current.id, optimized);
            setPersistedProduct(current);
            setPendingImageFile(null);
            setPreviewObjectUrl(null);
            setRemoveExistingImage(false);
          } catch (imageCause: unknown) {
            console.error(
              "Não foi possível enviar a foto do produto:",
              imageCause,
            );
            const reason = resolveProductImageError(imageCause, "upload");
            setError(
              hasDataChanges || !product
                ? `Dados do produto salvos, mas não foi possível enviar a foto: ${reason}`
                : reason,
            );
            return;
          }
        } else if (hasImageDelete) {
          setSubmittingLabel("Removendo foto...");
          try {
            current = await deleteProductImage(current.id);
            setPersistedProduct(current);
            setRemoveExistingImage(false);
          } catch (imageCause: unknown) {
            console.error(
              "Não foi possível remover a foto do produto:",
              imageCause,
            );
            const reason = resolveProductImageError(imageCause, "delete");
            setError(
              hasDataChanges
                ? `Dados do produto salvos, mas não foi possível remover a foto: ${reason}`
                : reason,
            );
            return;
          }
        }

        onSaved(current, initialMode);
      } catch (cause: unknown) {
        console.error("Não foi possível atualizar o produto:", cause);
        setError(resolveProductFormError(cause, "update"));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    setSubmittingLabel("Cadastrando produto...");
    setError(null);
    let createdProduct: Product;
    try {
      createdProduct = await createProduct({
        name: trimmedName,
        category,
        priceCents: Math.trunc(priceCents),
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
      });
      setPersistedProduct(createdProduct);
    } catch (cause: unknown) {
      console.error("Não foi possível cadastrar o produto:", cause);
      setError(resolveProductFormError(cause, "create"));
      setSubmitting(false);
      return;
    }

    if (pendingImageFile) {
      try {
        setSubmittingLabel("Otimizando foto...");
        const optimized = await optimizeProductImage(pendingImageFile);
        setSubmittingLabel("Enviando foto...");
        const withImage = await uploadProductImage(
          createdProduct.id,
          optimized,
        );
        setPersistedProduct(withImage);
        setPendingImageFile(null);
        setPreviewObjectUrl(null);
        onSaved(withImage, "created");
      } catch (imageCause: unknown) {
        console.error(
          "Produto cadastrado, mas falha no upload da foto:",
          imageCause,
        );
        const reason = resolveProductImageError(imageCause, "upload");
        setError(
          `Produto "${createdProduct.name}" cadastrado, mas o envio da foto falhou: ${reason} Tente novamente, troque a foto ou feche para manter sem foto.`,
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(false);
    onSaved(createdProduct, "created");
  }

  return (
    <ModalOverlay
      ariaLabelledBy="product-form-modal-title"
      disabled={submitting}
      maxWidthClass="max-w-[32rem]"
      onClose={() => {
        if (!product && persistedProduct) {
          onSaved(persistedProduct, "created");
          return;
        }
        onClose();
      }}
      sheetClassName="min-h-[80dvh] sm:min-h-0"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e8eee9] px-4 pt-4 pb-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f2ea] text-[#2f6840]">
            <ShoppingBag aria-hidden="true" size={20} />
          </div>
          <div className="min-w-0">
            <p className="m-0 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
              Catálogo de produtos
            </p>
            <h2
              className="m-0 truncate text-lg font-bold text-[#17211b]"
              id="product-form-modal-title"
            >
              {isEditing ? "Editar Produto" : "Novo Produto"}
            </h2>
          </div>
        </div>
        <IconButton
          aria-label="Fechar"
          className="shrink-0"
          disabled={submitting}
          icon={<X size={18} />}
          onClick={() => {
            if (!product && persistedProduct) {
              onSaved(persistedProduct, "created");
              return;
            }
            onClose();
          }}
          type="button"
        />
      </div>

      <form
        className="flex min-h-0 min-w-0 flex-1 flex-col"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3.5 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="grid shrink-0 gap-2 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#34443a]">
                Foto do produto (opcional)
              </span>
              <span className="text-[11px] font-medium text-[#617067]">
                JPG, PNG ou WebP · máx. 8 MB
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ProductThumbnail
                alt={name.trim() || "Preview do produto"}
                category={category}
                className="!h-20 !w-20 bg-white"
                imageUrl={displayedPreviewUrl}
                size="lg"
              />
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <input
                  accept={PRODUCT_IMAGE_ACCEPT}
                  className="sr-only"
                  disabled={submitting}
                  onChange={handleFileChange}
                  ref={fileInputRef}
                  type="file"
                />
                <Button
                  className="!min-h-10 h-10 flex items-center gap-1.5 px-3 text-xs"
                  disabled={submitting}
                  onClick={() => fileInputRef.current?.click()}
                  type="button"
                  variant="secondary"
                >
                  <Camera aria-hidden="true" size={15} />
                  <span>
                    {displayedPreviewUrl ? "Trocar foto" : "Adicionar foto"}
                  </span>
                </Button>
                {displayedPreviewUrl && (
                  <Button
                    className="!min-h-10 h-10 flex items-center gap-1.5 px-3 text-xs"
                    disabled={submitting}
                    onClick={handleRemovePhoto}
                    type="button"
                    variant="danger"
                  >
                    <Trash2 aria-hidden="true" size={14} />
                    <span>Remover foto</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          <label className="grid shrink-0 gap-1.5 text-sm font-bold text-[#34443a]">
            Nome *
            <input
              className={fieldClass}
              maxLength={120}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex.: Pomada Matte 80g"
              required
              type="text"
              value={name}
            />
          </label>

          <label className="grid shrink-0 gap-1.5 text-sm font-bold text-[#34443a]">
            Categoria *
            <select
              className={fieldClass}
              onChange={(event) => {
                setCategory(event.target.value as ProductCategory);
                if (error) setError(null);
              }}
              value={category}
            >
              {productCategoryOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid shrink-0 gap-1.5 text-sm font-bold text-[#34443a]">
            Preço *
            <CurrencyInput
              className={`${fieldClass} font-bold tracking-tight`}
              maxDigits={7}
              onChangeCents={(nextCents) => {
                setPriceCents(nextCents);
                if (error) setError(null);
              }}
              required
              valueCents={priceCents}
            />
            <span className="text-xs font-normal text-[#617067]">
              Digite apenas números (preenchimento automático em centavos).
            </span>
          </label>

          <label className="grid shrink-0 gap-1.5 text-sm font-bold text-[#34443a]">
            Descrição (opcional)
            <textarea
              className="min-h-[4.5rem] w-full rounded-[0.65rem] border border-[#c8d6ca] bg-white px-3.5 py-2.5 text-base font-normal text-[#23372a] focus-visible:outline-2 focus-visible:outline-[#2f6840]"
              maxLength={300}
              onChange={(event) => {
                setDescription(event.target.value);
                if (error) setError(null);
              }}
              placeholder="Detalhes do produto (tamanho, fragrância, marca...)"
              rows={3}
              value={description}
            />
          </label>

          <InlineMutationProgress active={submitting} label={submittingLabel} />

          {error && (
            <div className="shrink-0">
              <FeedbackMessage
                message={error}
                onClose={() => setError(null)}
                variant="error"
              />
            </div>
          )}
        </div>

        <div className="grid shrink-0 grid-cols-[auto_1fr] gap-2.5 border-t border-[#e8eee9] bg-white px-4 pt-3 pb-4 sm:px-5">
          <Button
            className="!min-h-11 h-11 px-4 text-sm whitespace-nowrap"
            disabled={submitting}
            onClick={() => {
              if (!product && persistedProduct) {
                onSaved(persistedProduct, "created");
                return;
              }
              onClose();
            }}
            type="button"
            variant="secondary"
          >
            {!product && persistedProduct ? "Fechar" : "Cancelar"}
          </Button>
          <Button
            className="!min-h-11 h-11 text-sm whitespace-nowrap"
            disabled={submitting}
            type="submit"
          >
            {submitting
              ? submittingLabel
              : isEditing
                ? "Salvar alterações"
                : "Cadastrar produto"}
          </Button>
        </div>
      </form>
    </ModalOverlay>
  );
}

function resolveProductFormError(
  cause: unknown,
  mode: "create" | "update",
): string {
  if (cause instanceof ApiError) {
    if (cause.status === 409) {
      return "Já existe um produto cadastrado com este nome. Escolha outro nome.";
    }
    if (cause.status === 403) {
      return "Seu perfil não possui permissão para gerenciar produtos.";
    }
    if (cause.status === 404) {
      return "Produto não encontrado.";
    }
  }
  return getApiErrorMessage(
    cause,
    mode === "create"
      ? "Não foi possível cadastrar o produto."
      : "Não foi possível atualizar o produto.",
  );
}
