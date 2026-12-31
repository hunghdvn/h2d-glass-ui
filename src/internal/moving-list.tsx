'use client';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import type { HTMLAttributes } from 'react';
import { ListMotion } from './list-motion';

/**
 * The `<ul>` of a List, whose rows slide when they change (spec phase 10 §3.6). It is all of a List
 * that is a client component, so a page that is a Server Component writes the rows, and they slide
 * when it is refreshed.
 */
export const MovingList = forwardRef<HTMLUListElement, HTMLAttributes<HTMLUListElement>>(
  function MovingList(props, ref) {
    const list = useRef<HTMLUListElement>(null);
    // As a `ref` on the `<ul>` would be, for fewer bytes than `mergeRefs`: a List may add 3 kB.
    useImperativeHandle(ref, () => list.current!, []);
    return (
      <ListMotion
        when={props.children}
        list={() => list.current}
        rowsOf={(ul) => [...ul.children] as HTMLElement[]}
      >
        <ul ref={list} {...props} />
      </ListMotion>
    );
  },
);
