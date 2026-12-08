"use client";

import React from "react";
import {
  FaGift,
  FaStar,
  FaCoffee,
  FaHeart,
  FaFire,
  FaCrown,
} from "react-icons/fa";

const NAMED_STAMP_ICONS: Record<string, React.ReactNode> = {
  star: <FaStar aria-hidden="true" />,
  coffee: <FaCoffee aria-hidden="true" />,
  gift: <FaGift aria-hidden="true" />,
  heart: <FaHeart aria-hidden="true" />,
  fire: <FaFire aria-hidden="true" />,
  crown: <FaCrown aria-hidden="true" />,
};

interface StampIconProps {
  icon?: string | null;
  className?: string;
}

/**
 * Renderiza el ícono de sello configurado por un comercio.
 * Soporta tanto claves nombradas ("star", "coffee", "crown", etc.)
 * como emojis o símbolos personalizados sin mostrar texto crudo.
 */
export default function StampIcon({ icon, className = "" }: StampIconProps) {
  const key = String(icon || "star").trim();
  const normalized = key.toLowerCase();
  const matched = NAMED_STAMP_ICONS[normalized];

  if (matched) {
    return (
      <span className={`inline-flex items-center justify-center ${className}`}>
        {matched}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center justify-center leading-none ${className}`}>
      {key || "★"}
    </span>
  );
}
