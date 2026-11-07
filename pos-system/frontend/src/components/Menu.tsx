// src/components/Menu.tsx
import React, { useState } from "react";
import {
  List,
  ListItem,
  ListItemText,
  Divider,
  Typography,
  Chip,
  Box,
  Paper,
} from "@mui/material";

interface Dish {
  id: number;
  name: string;
  price: number;
  category: string;
}

// Datos del menú extraídos del PDF de Oxen
const MENU_DATA: Dish[] = [
  // Burgers
  { id: 1, name: "Dali", price: 31000, category: "🍔 Burgers" },
  { id: 2, name: "Botero", price: 31000, category: "🍔 Burgers" },
  { id: 3, name: "Frida", price: 30000, category: "🍔 Burgers" },
  { id: 4, name: "Ozzy", price: 30000, category: "🍔 Burgers" },
  { id: 5, name: "Sabina", price: 32000, category: "🍔 Burgers" },
  { id: 6, name: "Mercury", price: 32000, category: "🍔 Burgers" },
  { id: 7, name: "Recco", price: 33000, category: "🍔 Burgers" },
  { id: 8, name: "Ox Tradicional", price: 28500, category: "🍔 Burgers" },
  { id: 9, name: "Picasso", price: 31000, category: "🍔 Burgers" },
  { id: 10, name: "Bowie", price: 30000, category: "🍔 Burgers" },

  // Sandwiches
  { id: 11, name: "Monet", price: 33000, category: "🥪 Sandwiches" },
  { id: 12, name: "Da Vinci", price: 32000, category: "🥪 Sandwiches" },
  { id: 13, name: "Marquez", price: 32000, category: "🥪 Sandwiches" },

  // Hot Dogs
  { id: 14, name: "Sinatra", price: 29500, category: "🌭 Hot Dogs" },
  { id: 15, name: "Presley", price: 28500, category: "🌭 Hot Dogs" },
  { id: 16, name: "La del Buey", price: 30000, category: "🌭 Hot Dogs" },
  { id: 17, name: "Man Ray", price: 28000, category: "🌭 Hot Dogs" },
  { id: 18, name: "Neruda", price: 28000, category: "🌭 Hot Dogs" },

  // Salchipapas
  { id: 19, name: "Ox Salvaje Ranchero (Personal)", price: 34500, category: "🍟 Salchipapas" },
  { id: 20, name: "Ox Salvaje Ranchero (Para dos)", price: 51500, category: "🍟 Salchipapas" },
  { id: 21, name: "Ox Ranchero (Personal)", price: 34000, category: "🍟 Salchipapas" },
  { id: 22, name: "Ox Ranchero (Para dos)", price: 51500, category: "🍟 Salchipapas" },
  { id: 23, name: "Ox Mexicana (Personal)", price: 34000, category: "🍟 Salchipapas" },
  { id: 24, name: "Ox Mexicana (Para dos)", price: 51500, category: "🍟 Salchipapas" },
  { id: 25, name: "Ox Rústica (Personal)", price: 32500, category: "🍟 Salchipapas" },
  { id: 26, name: "Ox Rústica (Para dos)", price: 50000, category: "🍟 Salchipapas" },
  { id: 27, name: "Ox Fusión (Personal)", price: 33500, category: "🍟 Salchipapas" },
  { id: 28, name: "Ox Fusión (Para dos)", price: 50500, category: "🍟 Salchipapas" },
  { id: 29, name: "Ox Parrillera (Personal)", price: 35000, category: "🍟 Salchipapas" },
  { id: 30, name: "Ox Parrillera (Para dos)", price: 52500, category: "🍟 Salchipapas" },
  { id: 31, name: "Mega Ox", price: 141000, category: "🍟 Salchipapas" },

  // Adiciones
  { id: 32, name: "Pulled Pork", price: 15000, category: "➕ Adiciones" },
  { id: 33, name: "Costilla Carnuda", price: 16000, category: "➕ Adiciones" },
  { id: 34, name: "Res Desmechada", price: 16000, category: "➕ Adiciones" },
  { id: 35, name: "Carne Angus", price: 13000, category: "➕ Adiciones" },
  { id: 36, name: "Pollo Cremoso", price: 12000, category: "➕ Adiciones" },
  { id: 37, name: "Tocineta", price: 8000, category: "➕ Adiciones" },
  { id: 38, name: "Salchicha Americana", price: 9000, category: "➕ Adiciones" },
  { id: 39, name: "Salchicha Ranchera", price: 13000, category: "➕ Adiciones" },
  { id: 40, name: "Adición Queso", price: 5500, category: "➕ Adiciones" },
  { id: 41, name: "Porción Papa Francesa", price: 7000, category: "➕ Adiciones" },
  { id: 42, name: "Maíz", price: 6000, category: "➕ Adiciones" },
  { id: 43, name: "Guacamole Artesanal", price: 5500, category: "➕ Adiciones" },
  { id: 44, name: "Pico de Gallo", price: 5500, category: "➕ Adiciones" },
  { id: 45, name: "Topping de Maduro", price: 6000, category: "➕ Adiciones" },

  // Adiciones Especiales
  { id: 46, name: "Show de Queso", price: 14000, category: "⭐ Adiciones Especiales" },
  { id: 47, name: "Cama de Queso", price: 11000, category: "⭐ Adiciones Especiales" },
  { id: 48, name: "Extra Oxen", price: 16000, category: "⭐ Adiciones Especiales" },

  // Bebidas
  { id: 49, name: "Gaseosa Personal", price: 6000, category: "🥤 Bebidas" },
  { id: 50, name: "Hit Personal", price: 6000, category: "🥤 Bebidas" },
  { id: 51, name: "Soda", price: 6000, category: "🥤 Bebidas" },
  { id: 52, name: "Agua Botella", price: 4000, category: "🥤 Bebidas" },
  { id: 53, name: "Gaseosa 1.5L", price: 11000, category: "🥤 Bebidas" },
  { id: 54, name: "Coca-Cola 1.5L", price: 11000, category: "🥤 Bebidas" },
  { id: 55, name: "Club Colombia", price: 8000, category: "🍺 Cervezas" },
  { id: 56, name: "Corona", price: 10000, category: "🍺 Cervezas" },
];

function formatPrice(price: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(price);
}

export default function Menu() {
  const categories = [...new Set(MENU_DATA.map((d) => d.category))];
  const [activeCategory, setActiveCategory] = useState<string>(categories[0]);

  const grouped: Record<string, Dish[]> = {};
  MENU_DATA.forEach((d) => {
    if (!grouped[d.category]) grouped[d.category] = [];
    grouped[d.category].push(d);
  });

  return (
    <Box>
      {/* Chips de categorías */}
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 1,
          justifyContent: "center",
          mb: 3,
        }}
      >
        {categories.map((cat) => (
          <Chip
            key={cat}
            label={cat}
            onClick={() => setActiveCategory(cat)}
            color={activeCategory === cat ? "primary" : "default"}
            variant={activeCategory === cat ? "filled" : "outlined"}
            sx={{ fontSize: "0.95rem", py: 2.5, px: 1 }}
          />
        ))}
      </Box>

      {/* Lista de platos de la categoría activa */}
      <Paper elevation={2} sx={{ borderRadius: 3, overflow: "hidden" }}>
        <Box
          sx={{
            bgcolor: "primary.main",
            color: "white",
            py: 1.5,
            px: 2,
          }}
        >
          <Typography variant="h5" fontWeight="bold">
            {activeCategory}
          </Typography>
        </Box>
        <List disablePadding>
          {(grouped[activeCategory] || []).map((dish, idx) => (
            <React.Fragment key={dish.id}>
              <ListItem
                sx={{
                  py: 1.5,
                  px: 2,
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                <ListItemText
                  primary={
                    <Typography variant="body1" fontWeight="medium">
                      {dish.name}
                    </Typography>
                  }
                />
                <Typography
                  variant="body1"
                  fontWeight="bold"
                  color="primary.main"
                  sx={{ whiteSpace: "nowrap", ml: 2 }}
                >
                  {formatPrice(dish.price)}
                </Typography>
              </ListItem>
              {idx < (grouped[activeCategory] || []).length - 1 && (
                <Divider component="li" />
              )}
            </React.Fragment>
          ))}
        </List>
      </Paper>
    </Box>
  );
}
