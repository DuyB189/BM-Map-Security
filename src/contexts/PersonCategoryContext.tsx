import React, { createContext, useContext } from "react";
import { PersonCategoryNode } from "../types";
import { DEFAULT_PERSON_CATEGORIES } from "../utils/personCategories";

interface PersonCategoryContextValue {
	categories: PersonCategoryNode[];
	setCategories: (next: PersonCategoryNode[]) => void;
}

const PersonCategoryContext = createContext<PersonCategoryContextValue>({
	categories: DEFAULT_PERSON_CATEGORIES,
	setCategories: () => {},
});

export function PersonCategoryProvider({
	categories,
	setCategories,
	children,
}: {
	categories: PersonCategoryNode[];
	setCategories: (next: PersonCategoryNode[]) => void;
	children: React.ReactNode;
}) {
	return (
		<PersonCategoryContext.Provider value={{ categories, setCategories }}>
			{children}
		</PersonCategoryContext.Provider>
	);
}

export function usePersonCategories() {
	return useContext(PersonCategoryContext);
}
