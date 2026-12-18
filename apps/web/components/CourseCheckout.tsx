"use client";

import { Payment } from "@mercadopago/sdk-react";
import { CheckCircle2, Loader2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { estimateServiceFee, formatClp } from "@naty/shared";
import { PurchaseTracker } from "@/components/PurchaseTracker";
import { BRICK_CUSTOMIZATION, ensureMercadoPago } from "@/lib/mercadopago-client";
import { trpc } from "@/lib/trpc";
import { whatsappWithMessage } from "@/lib/site";

type BrickFormData = {
  token: string;
  payment_method_id: string;
  issuer_id?: string;
  installments?: number;
  payer?: { email?: string };
};

type Notice = { tone: "error" | "warn"; message: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CourseCheckout({
  course,
}: {
  course: { id: number; title: string; priceClp: number; accessMonths: number | null };
}) {
  const { data: config } = trpc.config.useQuery();
  const [step, setStep] = useState<"datos" | "pago" | "listo">("datos");
  const [customer, setCustomer] = useState({ name: "", email: "", phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingPublicId, setPendingPublicId] = useState<string | null>(null);
  // Para avisar la compra a la publicidad: el id del pago aprobado (sirve para no contarla dos veces).
  const [paidPublicId, setPaidPublicId] = useState<string | null>(null);

  const purchase = trpc.course.purchase.useMutation();

  useEffect(() => {
    if (config?.mercadoPagoPublicKey) ensureMercadoPago(config.mercadoPagoPublicKey);
  }, [config?.mercadoPagoPublicKey]);

  // Mientras el banco valida el pago, se pregunta cada 4 segundos; el webhook lo resuelve en paralelo.
  const { data: polled } = trpc.course.purchaseStatus.useQuery(
    { publicId: pendingPublicId ?? "" },
    {
      enabled: pendingPublicId !== null,
      refetchInterval: query =>
        query.state.data?.status === "approved" || query.state.data?.status === "rejected"
          ? false
          : 4000,
    }
  );

  useEffect(() => {
    if (!pendingPublicId || !polled) return;
    if (polled.status === "approved") {
      setPaidPublicId(pendingPublicId);
      setPendingPublicId(null);
      setStep("listo");
    } else if (polled.status === "rejected" || polled.status === "cancelled") {
      setPendingPublicId(null);
      setNotice({
        tone: "error",
        message: "El pago no se pudo completar. Prueba con otro medio de pago.",
      });
    }
  }, [pendingPublicId, polled]);

  const chargeClp = course.priceClp + estimateServiceFee(course.priceClp);

  // El SDK recrea el formulario cuando cambian estas referencias: sólo cambian si cambia el monto o el correo.
  const initialization = useMemo(
    () => ({ amount: chargeClp, payer: { email: customer.email } }),
    [chargeClp, customer.email]
  );

  const submitRef = useRef<(data: { formData: BrickFormData }) => Promise<void>>(async () => {});
  submitRef.current = async ({ formData }) => {
    setNotice(null);
    try {
      const response = await purchase.mutateAsync({
        courseId: course.id,
        customer: {
          name: customer.name,
          email: customer.email,
          phone: customer.phone.trim() || undefined,
        },
        formData: {
          token: formData.token,
          payment_method_id: formData.payment_method_id,
          issuer_id: formData.issuer_id,
          installments: formData.installments ?? 1,
          payer: { email: formData.payer?.email ?? customer.email },
        },
      });

      if (response.outcome === "approved") {
        setPaidPublicId(response.publicId);
        setStep("listo");
      } else if (response.outcome === "in_process") setPendingPublicId(response.publicId);
      else setNotice({ tone: "error", message: response.message });
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "No se pudo procesar el pago.",
      });
    }
  };
  const handleSubmit = useCallback(
    (data: { formData: BrickFormData }) => submitRef.current(data),
    []
  );
  const handleError = useCallback(
    () =>
      setNotice({
        tone: "error",
        message: "Ocurrió un problema al cargar el pago. Intenta de nuevo.",
      }),
    []
  );

  function continueToPayment(event: React.FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (customer.name.trim().length < 2) found.name = "Necesitamos tu nombre.";
    if (!EMAIL_PATTERN.test(customer.email.trim())) found.email = "Revisa tu correo electrónico.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setCustomer(current => ({
      ...current,
      email: current.email.trim().toLowerCase(),
      name: current.name.trim(),
    }));
    setStep("pago");
  }

  if (step === "listo") {
    return (
      <div
        className="notice"
        role="status"
        style={{ display: "grid", gap: ".8rem", justifyItems: "start" }}
      >
        {paidPublicId ? (
          <PurchaseTracker id={paidPublicId} value={course.priceClp} currency="CLP" />
        ) : null}
        <p
          style={{
            margin: 0,
            display: "flex",
            gap: ".5rem",
            alignItems: "center",
            fontWeight: 700,
          }}
        >
          <CheckCircle2 size={20} aria-hidden="true" /> ¡Pago aprobado! Ya eres parte del curso.
        </p>
        <p style={{ margin: 0 }}>
          Te enviamos un correo a <strong>{customer.email}</strong> con el botón para entrar al
          aula. Si no lo ves en unos minutos, revisa la carpeta de spam, o pídelo de nuevo en el
          aula con este mismo correo.
        </p>
        <Link className="primary-link" href="/aula">
          Ir al aula
        </Link>
      </div>
    );
  }

  if (config && !config.paymentsEnabled) {
    return (
      <div className="notice" data-tone="warn">
        <TriangleAlert size={18} />
        <span>
          La compra en línea todavía no está disponible.{" "}
          <a
            className="text-link"
            href={whatsappWithMessage(`Hola, quiero inscribirme en el curso "${course.title}".`)}
            target="_blank"
            rel="noreferrer"
          >
            Escríbenos por WhatsApp
          </a>{" "}
          y te ayudamos a inscribirte.
        </span>
      </div>
    );
  }

  if (step === "datos") {
    return (
      <form onSubmit={continueToPayment} className="stack" style={{ maxWidth: "520px" }} noValidate>
        <div className="field">
          <label htmlFor="cc-name">Nombre completo</label>
          <input
            id="cc-name"
            autoComplete="name"
            value={customer.name}
            onChange={e => setCustomer({ ...customer, name: e.target.value })}
          />
          {errors.name ? <p className="field-error">{errors.name}</p> : null}
        </div>
        <div className="field">
          <label htmlFor="cc-email">Correo electrónico</label>
          <input
            id="cc-email"
            type="email"
            autoComplete="email"
            value={customer.email}
            onChange={e => setCustomer({ ...customer, email: e.target.value })}
          />
          <p style={{ fontSize: ".78rem", margin: 0, opacity: 0.75 }}>
            Aquí te enviamos el enlace para entrar al aula. Con este mismo correo vas a ingresar
            siempre.
          </p>
          {errors.email ? <p className="field-error">{errors.email}</p> : null}
        </div>
        <div className="field">
          <label htmlFor="cc-phone">Teléfono (opcional)</label>
          <input
            id="cc-phone"
            type="tel"
            autoComplete="tel"
            value={customer.phone}
            onChange={e => setCustomer({ ...customer, phone: e.target.value })}
          />
        </div>
        <button type="submit" className="primary-link">
          Continuar al pago
        </button>
      </form>
    );
  }

  if (!config?.mercadoPagoPublicKey) {
    return (
      <p style={{ display: "flex", gap: ".5rem", alignItems: "center" }}>
        <Loader2 size={16} className="animate-spin" /> Cargando el pago…
      </p>
    );
  }

  return (
    <div style={{ maxWidth: "560px" }}>
      <p style={{ marginTop: 0 }}>
        Compra para <strong>{customer.name}</strong> ({customer.email}){" "}
        <button
          type="button"
          className="text-link"
          onClick={() => setStep("datos")}
          disabled={pendingPublicId !== null}
        >
          Cambiar
        </button>
      </p>
      <p style={{ fontSize: ".85rem", opacity: 0.8 }}>
        {formatClp(course.priceClp)} + {formatClp(chargeClp - course.priceClp)} de gastos por
        servicio (comisión de Mercado Pago y de la plataforma) — total a pagar:{" "}
        <strong>{formatClp(chargeClp)}</strong>.
      </p>

      {pendingPublicId ? (
        <div className="notice">
          <Loader2 size={18} className="animate-spin" />
          <span>
            Estamos validando tu pago. Puede tardar unos segundos; no cierres esta página…
          </span>
        </div>
      ) : (
        <div className="payment-brick">
          <Payment
            initialization={initialization}
            customization={BRICK_CUSTOMIZATION}
            onError={handleError}
            onSubmit={handleSubmit}
          />
        </div>
      )}

      {notice ? (
        <div className="notice" data-tone={notice.tone} style={{ marginTop: "1rem" }}>
          <TriangleAlert size={18} />
          <span>{notice.message}</span>
        </div>
      ) : null}
    </div>
  );
}
