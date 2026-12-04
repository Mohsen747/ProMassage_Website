import core from "./core";
import home from "./home";
import healthForm from "./healthForm";
import pages from "./pages";
import servicesData from "./servicesData";
import faqTestimonials from "./faqTestimonials";

const en = {
  ...core,
  home,
  healthForm,
  ...pages,
  servicesCatalog: servicesData,
  ...faqTestimonials,
} as const;

export default en;
